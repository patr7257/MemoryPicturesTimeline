// The film of a flight to a vacation: one shot from the globe on the page, down
// to the plane in the clouds, along the true route and into the haze over the
// destination. Draws the moment it is asked for (`draw(t)`) and keeps no clock,
// so any frame can be looked at on its own. Imports three: dynamic import only.
import * as THREE from "three";

import {
  CLOUD_TOP,
  QUALITY,
  cameraRig,
  climbShare,
  goesThroughNight,
  lerp,
  planeBank,
  planeHeight,
  planeLength,
  planeTurn,
  planFlight,
  routeShare,
  smooth,
  smoother,
  sunSpot,
  type FlightPlan,
} from "../../../lib/flight-plan";
import { clamp, slerp, latLngToVec, vecToLatLng, type Vec3 } from "../../../lib/globe-math";
import { ENGINE, airlinerGeometry, lampGeometry, trailGeometry } from "./airliner";
import type { FlightPictures } from "./assets";
import {
  CLOUD_FRAGMENT,
  EARTH_FRAGMENT,
  FULL_VERTEX,
  LAMP_FRAGMENT,
  LAMP_VERTEX,
  NOISE_FRAGMENT,
  PLANE_FRAGMENT,
  PLANE_VERTEX,
  SHADE_FRAGMENT,
  SHADE_VERTEX,
  TRAIL_FRAGMENT,
  TRAIL_VERTEX,
} from "./glsl";
import type { GlobeView } from "./globe-view";

export type FilmFrame = {
  // The part of the window the picture fills: the globe's own box at first, in
  // CSS pixels from the top left.
  box: { left: number; top: number; width: number; height: number };
  // 0 clear, 1 nothing but haze.
  haze: number;
  // Where the plane is, for the clock on the progress line.
  lng: number;
};

export type Film = {
  resize: (width: number, height: number, ratio: number) => void;
  setLevel: (level: number) => void;
  // Compiles every shader and sends every picture to the graphics card.
  prepare: () => Promise<void>;
  // `held`: seconds spent circling while the page is not there yet.
  draw: (t: number, held?: number) => FilmFrame;
  // Which flight to show, from which globe (null: none to start from), and the
  // colour of the page the haze turns into, as screen values from 0 to 1.
  setRoute: (plan: FlightPlan, view: GlobeView | null, paper: readonly [number, number, number]) => void;
  dispose: () => void;
};

const NOISE_SIZE = 64;
const SHADE_SIZE = 1024;
// How far the clouds are drawn in three dimensions, in earth radii.
const REACH = 0.34;
const v3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
const tuple = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];

export function createFilm(opts: {
  renderer: THREE.WebGLRenderer;
  pictures: FlightPictures;
  // The land of the drawn globe (loadLandMask).
  land: HTMLCanvasElement;
}): Film {
  const { renderer } = opts;
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders do it themselves

  const bin: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T): T => {
    bin.push(x);
    return x;
  };

  // --- Pictures ---
  const picture = (image: ImageBitmap, colour: boolean, repeat = true) => {
    const t = keep(new THREE.Texture(image));
    t.flipY = false;
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (!colour) t.format = THREE.RedFormat;
    t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    return t;
  };
  const tEarth = picture(opts.pictures.earth, true);
  const tEurope = picture(opts.pictures.europe, true, false);
  const tNight = picture(opts.pictures.night, false);
  const tRelief = picture(opts.pictures.relief, false);
  const tClouds = picture(opts.pictures.clouds, false);
  const tLand = keep(new THREE.CanvasTexture(opts.land));
  tLand.anisotropy = 4;

  const noise = keep(new THREE.WebGL3DRenderTarget(NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, { depthBuffer: false }));
  noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = THREE.RepeatWrapping;
  noise.texture.minFilter = THREE.LinearMipmapLinearFilter;
  noise.texture.magFilter = THREE.LinearFilter;

  const near = keep(
    new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
  );
  const shade = keep(new THREE.WebGLRenderTarget(SHADE_SIZE, SHADE_SIZE, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  shade.depthTexture = keep(new THREE.DepthTexture(SHADE_SIZE, SHADE_SIZE, THREE.UnsignedIntType));
  shade.depthTexture.compareFunction = THREE.LessEqualCompare;
  shade.depthTexture.minFilter = shade.depthTexture.magFilter = THREE.LinearFilter;

  // --- What every shader shares ---
  const u = {
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uAir: { value: 0.006 },
    uExposure: { value: 1 },
    uCam: { value: new THREE.Vector3() },
    uHeight: { value: 2 },
    uRight: { value: new THREE.Vector3() },
    uUp: { value: new THREE.Vector3() },
    uAhead: { value: new THREE.Vector3() },
    uCentre: { value: new THREE.Vector2() },
    uTan: { value: 0.001 },
    uFrom: { value: new THREE.Vector3(1, 0, 0) },
    uTo: { value: new THREE.Vector3(1, 0, 0) },
    uBank: { value: new THREE.Vector2(0.9, 0.86) },
    uDrift: { value: new THREE.Matrix3() },
    uReach: { value: REACH },
    uNear: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uHaze: { value: 0 },
    uPaper: { value: new THREE.Vector3(1, 1, 1) },
    uUpHere: { value: new THREE.Vector3() },
    uFlex: { value: 0 },
    uModel: { value: new THREE.Matrix4() },
    uProject: { value: new THREE.Matrix4() },
    uShade: { value: new THREE.Matrix4() },
    uWhere: { value: new THREE.Vector3() },
    tClouds: { value: tClouds },
    tNoise: { value: noise.texture as THREE.Texture },
    tFront: { value: near.textures[1] },
  };
  const material = (vertexShader: string, fragmentShader: string, own: Record<string, THREE.IUniform> = {}, more: THREE.ShaderMaterialParameters = {}) =>
    keep(
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader,
        fragmentShader,
        uniforms: { ...u, ...own },
        depthTest: false,
        depthWrite: false,
        ...more,
      }),
    );

  const screen = keep(new THREE.BufferGeometry());
  screen.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const camera = new THREE.Camera();
  const stage = (object: THREE.Object3D) => {
    object.frustumCulled = false;
    object.matrixAutoUpdate = false;
    const scene = new THREE.Scene();
    scene.matrixWorldAutoUpdate = false;
    scene.add(object);
    return scene;
  };

  const noiseMat = material(FULL_VERTEX, NOISE_FRAGMENT, { uSlice: { value: 0 } });
  const noiseStage = stage(new THREE.Mesh(screen, noiseMat));

  const earthMat = material(FULL_VERTEX, EARTH_FRAGMENT, {
    tEarth: { value: tEarth },
    tEurope: { value: tEurope },
    tNight: { value: tNight },
    tRelief: { value: tRelief },
    tLand: { value: tLand },
    tNear: { value: near.textures[0] },
    uReveal: { value: 0 },
    uFrame: { value: new THREE.Vector4(0, 0, 1, 1) },
    uView: { value: new THREE.Matrix3() },
  });
  const earthStage = stage(new THREE.Mesh(screen, earthMat));

  const cloudMat = material(FULL_VERTEX, CLOUD_FRAGMENT, {
    uGrain: { value: new THREE.Vector2() },
    uScale: { value: 2 },
    uSteps: { value: 48 },
    uPlane: { value: 1 },
  });
  const cloudStage = stage(new THREE.Mesh(screen, cloudMat));

  const planeShape = keep(airlinerGeometry());
  const solid = { depthTest: true, depthWrite: true, side: THREE.DoubleSide };
  const planeMat = material(PLANE_VERTEX, PLANE_FRAGMENT, { tShade: { value: shade.depthTexture }, uBounce: { value: new THREE.Vector3() } }, solid);
  const shadeMat = material(SHADE_VERTEX, SHADE_FRAGMENT, {}, { ...solid, colorWrite: false });
  const planeStage = stage(new THREE.Mesh(planeShape, planeMat));
  const shadeStage = stage(new THREE.Mesh(planeShape, shadeMat));

  const trailMat = material(
    TRAIL_VERTEX,
    TRAIL_FRAGMENT,
    {
      uPlaneAt: { value: new THREE.Vector3() },
      uBack: { value: new THREE.Vector3() },
      uSide: { value: new THREE.Vector3() },
      uLength: { value: 34 },
      uClimb: { value: 0 },
      uRound: { value: 0.002 },
      uEngine: { value: new THREE.Vector3(ENGINE.side, ENGINE.up, ENGINE.length - ENGINE.front) },
      uShow: { value: 0 },
      uFlow: { value: 0 },
    },
    { depthTest: true, transparent: true, side: THREE.DoubleSide },
  );
  const trailStage = stage(new THREE.Mesh(keep(trailGeometry()), trailMat));

  const lampMat = material(
    LAMP_VERTEX,
    LAMP_FRAGMENT,
    { uPx: { value: 20 }, uTime: { value: 0 }, uDark: { value: 0 } },
    { depthTest: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
  );
  const lampStage = stage(new THREE.Points(keep(lampGeometry()), lampMat));

  // --- The route ---
  let plan = planFlight({ lat: 0, lng: 60 });
  let view: GlobeView | null = null;
  let a: Vec3 = [1, 0, 0];
  let b: Vec3 = [0, 0, 1];
  // Of the great circle: it points to the left of the route.
  const axis = new THREE.Vector3(0, 1, 0);
  let side = 1;
  const spot = (share: number) => v3(slerp(a, b, share));

  function setRoute(next: FlightPlan, from: GlobeView | null, paper: readonly [number, number, number]) {
    plan = next;
    view = from;
    a = latLngToVec(plan.from.lat, plan.from.lng);
    b = latLngToVec(plan.to.lat, plan.to.lng);
    u.uFrom.value.copy(v3(a));
    u.uTo.value.copy(v3(b));
    u.uPaper.value.set(...paper);
    axis.copy(v3(slerp(a, b, 0.5)).cross(v3(b)).normalize());
    // On which side of the plane the camera flies. Against the sun by day, for the
    // light on the sea and round the clouds; away from it when the flight goes
    // through the night, where the towns are lit.
    const half = routeShare(plan, (plan.dive + plan.hold) / 2);
    const sun = sunSpot(plan.departUtc + half * plan.hours);
    const sunLeft = v3(latLngToVec(sun.lat, sun.lng)).dot(axis) >= 0;
    side = sunLeft === goesThroughNight(plan) ? 1 : -1;
  }

  let width = 1;
  let height = 1;
  let ratio = 1;
  let level = 0;
  let frame = 0;
  let ready = false;

  function size() {
    const q = QUALITY[level];
    const pixels = Math.min(ratio, q.pixels);
    renderer.setPixelRatio(pixels);
    renderer.setSize(width, height, false);
    const w = Math.max(1, Math.round(width * pixels));
    const h = Math.max(1, Math.round(height * pixels));
    u.uSize.value.set(w, h);
    // Clouds are soft: their picture never needs more than this many pixels.
    const share = Math.min(q.clouds, Math.sqrt(330_000 / (w * h)));
    near.setSize(Math.max(8, Math.round(w * share)), Math.max(8, Math.round(h * share)));
    cloudMat.uniforms.uScale.value = w / near.width;
    cloudMat.uniforms.uSteps.value = q.steps;
  }

  function makeNoise() {
    for (let i = 0; i < NOISE_SIZE; i++) {
      noiseMat.uniforms.uSlice.value = (i + 0.5) / NOISE_SIZE;
      // The smaller copies are made once, after the last slice.
      noise.texture.generateMipmaps = i === NOISE_SIZE - 1;
      renderer.setRenderTarget(noise, i);
      renderer.render(noiseStage, camera);
    }
    renderer.setRenderTarget(null);
  }

  // Scratch.
  const up = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const left = new THREE.Vector3();
  const plane = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);

  function draw(t: number, held = 0): FilmFrame {
    if (!ready) {
      ready = true;
      makeNoise();
    }
    frame++;
    const narrow = width < height;
    const share = routeShare(plan, t);
    const tall = planeHeight(plan, t);
    const L = planeLength(plan, t);
    const climb = climbShare(plan, t);

    // The plane: on the great circle, nose along it.
    up.copy(spot(share));
    left.copy(axis);
    ahead.crossVectors(left, up).normalize();
    left.crossVectors(up, ahead);
    plane.copy(up).multiplyScalar(1 + tall);
    const holding = smooth(0, 1.4, held);
    const swing = holding * held * 0.32;
    const heading = planeTurn(plan, t) * side + swing;
    const bank = planeBank(plan, t) * side + 0.42 * holding * (1 - smooth(plan.hold, plan.hold + 0.8, t));
    const rise = (planeHeight(plan, t + 0.05) - planeHeight(plan, t - 0.05)) / 0.1 / L;
    const pitch = clamp(rise * 0.03, -0.14, 0.2) + 0.025;

    // x left, y up, z ahead.
    m.makeBasis(left, up, ahead);
    turn.makeRotationY(heading).multiply(new THREE.Matrix4().makeRotationX(-pitch)).multiply(new THREE.Matrix4().makeRotationZ(-bank));
    const model = u.uModel.value.multiplyMatrices(m, turn);

    // --- The camera around it ---
    const rig = cameraRig(plan, t);
    const around = THREE.MathUtils.degToRad(rig.around) + holding * held * 0.12;
    const above = THREE.MathUtils.degToRad(rig.above);
    const away = rig.away * (narrow ? 1.5 : 1) * L;
    eye
      .copy(ahead)
      .multiplyScalar(Math.cos(around) * Math.cos(above))
      .addScaledVector(left, side * Math.sin(around) * Math.cos(above))
      .addScaledVector(up, Math.sin(above));
    // The hand that holds it is never quite still.
    eye.addScaledVector(up, 0.012 * Math.sin(t * 2.3)).addScaledVector(left, 0.012 * Math.sin(t * 1.6 + 2));
    const offset = eye.clone().multiplyScalar(away);
    look.copy(ahead).multiplyScalar(rig.ahead * (narrow ? 0.15 : 1) * L).sub(offset);
    // The plane a little under the middle on a phone, where the line is below.
    look.addScaledVector(up, (narrow ? 0.02 : 0.0) * L);
    m.lookAt(new THREE.Vector3(), look, up);
    q1.setFromRotationMatrix(m);
    let eyeHeight = tall + offset.dot(up);
    const eyeAt = plane.clone().add(offset);

    // --- From the globe on the page ---
    const dive = smoother(0, plan.dive, t);
    let tanY = Math.tan(THREE.MathUtils.degToRad(narrow ? 27 : 20.5));
    let centreX = width / 2;
    let centreY = height / 2;
    const box = { left: 0, top: 0, width, height };
    if (dive < 1) {
      const start = view ?? { lat: plan.from.lat, lng: plan.from.lng, dist: 3.3, tan: Math.tan(THREE.MathUtils.degToRad(20)), box };
      const from = latLngToVec(start.lat, start.lng);
      const dir = v3(slerp(from, tuple(eyeAt.clone().normalize()), smoother(0, plan.dive * 0.86, t)));
      const h = Math.exp(lerp(Math.log(start.dist - 1), Math.log(eyeHeight), smoother(plan.dive * 0.04, plan.dive, t)));
      m.lookAt(dir, new THREE.Vector3(), Math.abs(dir.y) > 0.999 ? Z : Y);
      q0.setFromRotationMatrix(m);
      eyeHeight = h;
      eyeAt.copy(dir).multiplyScalar(1 + h);
      q1.copy(q0.slerp(q1, smoother(plan.dive * 0.4, plan.dive, t)));
      // The window opens from the globe's own box.
      const open = smoother(0, plan.dive * 0.52, t);
      const g = start.box;
      box.left = lerp(g.left, 0, open);
      box.top = lerp(g.top, 0, open);
      box.width = lerp(g.width, width, open);
      box.height = lerp(g.height, height, open);
      const slope0 = (2 * start.tan) / g.height;
      const slope1 = (2 * tanY) / height;
      tanY = (Math.exp(lerp(Math.log(slope0), Math.log(slope1), open)) * height) / 2;
      centreX = lerp(g.left + g.width / 2, width / 2, open);
      centreY = lerp(g.top + g.height / 2, height / 2, open);
    }

    const pixels = u.uSize.value.y / height;
    u.uCam.value.copy(eyeAt);
    u.uHeight.value = eyeHeight;
    u.uRight.value.set(1, 0, 0).applyQuaternion(q1);
    u.uUp.value.set(0, 1, 0).applyQuaternion(q1);
    u.uAhead.value.set(0, 0, -1).applyQuaternion(q1);
    u.uTan.value = (2 * tanY) / u.uSize.value.y;
    u.uCentre.value.set(centreX * pixels, (height - centreY) * pixels);

    // --- Light ---
    const utc = plan.departUtc + share * plan.hours;
    const sun = sunSpot(utc);
    u.uSun.value.copy(v3(latLngToVec(sun.lat, sun.lng)));
    // The globe one leaves is lit from the front, as it is drawn: a dark side in
    // the middle of it would look like a stain. The true hour comes with the dive.
    const hour = smoother(plan.dive * 0.42, plan.dive * 0.85, t);
    if (hour < 1) {
      s.copy(eyeAt).normalize().addScaledVector(u.uRight.value, -0.45).addScaledVector(u.uUp.value, 0.4).normalize();
      u.uSun.value.lerp(s, 1 - hour).normalize();
    }
    u.uUpHere.value.copy(up);
    // As low as the clouds: night falls on the plane when it falls on them.
    u.uWhere.value.copy(up).multiplyScalar(1 + Math.min(tall, CLOUD_TOP));
    const high = u.uSun.value.dot(up);
    // Not as dark for the eye while the sun itself is in the picture.
    const dip = Math.sqrt(2 * eyeHeight);
    const glare = smooth(-dip - 0.08, -dip + 0.06, high) * smooth(0.1, 0.75, u.uSun.value.dot(u.uAhead.value));
    const dark = (1 - smooth(-0.14, 0.1, high)) * (1 - 0.85 * glare);
    u.uExposure.value = lerp(lerp(0.62, 0.9, 1 - smooth(0.1, 0.5, high)), 2.4, dark);
    // Thin air round the whole globe, thicker near the plane, as the clouds are.
    // It rises with the plane as well: a sky, never black space.
    const thick = clamp(tall * 0.34, 0.013, 0.03);
    u.uAir.value = Math.exp(lerp(Math.log(thick), Math.log(0.0045), smooth(0.12, 1.6, eyeHeight)));

    // --- Clouds ---
    u.uNear.value = 1 - smooth(0.1, 0.42, eyeHeight);
    // They travel with the plane, but for its own speed through them.
    const own = L * 5.5 * Math.max(0, t + held - plan.dive * 0.6);
    m.makeRotationAxis(axis, -(share * plan.angle - own));
    u.uDrift.value.setFromMatrix4(m);
    cloudMat.uniforms.uPlane.value = offset.length();
    cloudMat.uniforms.uGrain.value.set((frame * 0.61803) % 1, (frame * 0.7548) % 1);

    // --- The end ---
    const haze = smoother(plan.haze - 0.65, plan.haze + 0.12, t);
    u.uHaze.value = haze;

    // --- The start ---
    earthMat.uniforms.uReveal.value = lerp(-0.5, 2.7, smooth(0.08, plan.dive * 0.62, t));
    earthMat.uniforms.uFrame.value.set(box.left * pixels, (height - box.top - box.height) * pixels, box.width * pixels, box.height * pixels);
    m.makeRotationFromQuaternion(q1).transpose();
    earthMat.uniforms.uView.value.setFromMatrix4(m);

    // --- Draw ---
    // The plane is measured in plane lengths from the camera: exact, however small.
    s.copy(plane).sub(eyeAt).divideScalar(L);
    const apart = s.length();
    model.setPosition(s);
    m.makeRotationFromQuaternion(q1).transpose();
    const nearZ = Math.max(0.05, apart * 0.1);
    const farZ = apart + 90;
    const slope = tanY;
    const cx = (2 * centreX) / width - 1;
    const cy = 1 - (2 * centreY) / height;
    const aspect = width / height;
    u.uProject.value
      .set(1 / (slope * aspect), 0, -cx, 0, 0, 1 / slope, -cy, 0, 0, 0, -(farZ + nearZ) / (farZ - nearZ), (-2 * farZ * nearZ) / (farZ - nearZ), 0, 0, -1, 0)
      .multiply(m);
    const planeShown = apart < 60 && haze < 0.995;
    // The wings bend up under the load, more in a bank, and shiver a little.
    u.uFlex.value = 0.05 + 0.05 * Math.abs(bank) + 0.0035 * Math.sin(t * 9) * Math.sin(t * 2.1);

    if (planeShown) {
      // Seen from the sun, for the shadow of the wings on the body.
      const d = u.uSun.value;
      s.crossVectors(Math.abs(d.y) > 0.9 ? Z : Y, d).normalize();
      const top = new THREE.Vector3().crossVectors(d, s);
      m.set(s.x, s.y, s.z, 0, top.x, top.y, top.z, 0, -d.x, -d.y, -d.z, 0, 0, 0, 0, 1);
      const spin = model.clone().setPosition(0, 0, 0);
      u.uShade.value.makeScale(1 / 0.64, 1 / 0.64, 1 / 0.8).multiply(m).multiply(spin);
      const glow = clamp(high * 1.4, 0, 1);
      (planeMat.uniforms.uBounce.value as THREE.Vector3).set(0.05 + 1.1 * glow, 0.055 + 1.08 * glow, 0.07 + 1.06 * glow).multiplyScalar(0.72);
      renderer.setRenderTarget(shade);
      renderer.clear(false, true, false);
      renderer.render(shadeStage, camera);
    }
    if (u.uNear.value > 0) {
      renderer.setRenderTarget(near);
      renderer.render(cloudStage, camera);
    }
    renderer.setRenderTarget(null);
    renderer.clear(true, true, false);
    renderer.render(earthStage, camera);
    if (planeShown) {
      renderer.render(planeStage, camera);
      const show = smooth(CLOUD_TOP * 1.02, CLOUD_TOP * 1.7, tall) * (1 - haze);
      if (show > 0) {
        s.copy(plane).sub(eyeAt).divideScalar(L);
        const tr = trailMat.uniforms;
        (tr.uPlaneAt.value as THREE.Vector3).copy(s);
        (tr.uBack.value as THREE.Vector3).copy(ahead).multiplyScalar(-1);
        (tr.uSide.value as THREE.Vector3).copy(left);
        tr.uRound.value = L;
        tr.uClimb.value = clamp(rise * 0.02, -0.12, 0.12);
        tr.uShow.value = show * lerp(0.75, 1, climb);
        tr.uFlow.value = (t + held) * 3.5;
        renderer.render(trailStage, camera);
      }
      lampMat.uniforms.uPx.value = clamp((u.uSize.value.y * 0.075) / Math.max(0.6, apart), 5, 90) * (0.35 / tanY);
      lampMat.uniforms.uTime.value = t + held;
      lampMat.uniforms.uDark.value = dark;
      renderer.render(lampStage, camera);
    }
    return { box, haze, lng: vecToLatLng(tuple(up)).lng };
  }

  return {
    resize(w, h, r) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      ratio = r;
      size();
    },
    setLevel(next) {
      level = next;
      size();
    },
    async prepare() {
      const breath = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
      await Promise.all([noiseStage, earthStage, cloudStage, planeStage, shadeStage, trailStage, lampStage].map((scene) => renderer.compileAsync(scene, camera)));
      // One at a time, so the page can move in between.
      for (const t of [tLand, tClouds, tRelief, tNight, tEurope, tEarth]) {
        await breath();
        renderer.initTexture(t);
      }
      // The first drawing with a shader is slow: do it where nobody sees it.
      await breath();
      [width, height, ratio] = [48, 48, 1];
      size();
      draw(plan.dive + 0.6);
      // All of that was only handed over: ready is when the graphics card is done,
      // or the flight would start with a frozen picture.
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      for (let i = 0; fence && i < 200 && !gl.isContextLost(); i++) {
        const state = gl.clientWaitSync(fence, 0, 0);
        if (state !== gl.TIMEOUT_EXPIRED) break;
        await new Promise<void>((resolve) => setTimeout(resolve, 25));
      }
      if (fence) gl.deleteSync(fence);
    },
    draw,
    setRoute,
    dispose() {
      renderer.setRenderTarget(null);
      for (const x of bin) x.dispose();
    },
  };
}
