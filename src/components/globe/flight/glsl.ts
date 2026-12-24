// The shaders of the flight: one pass draws the whole earth and its air by
// following a ray per pixel (exact at any height, no mesh), a smaller pass walks
// through the clouds near the camera, and the plane is shaded in the same light.
// Lengths are earth radii. Nothing here needs three.js.
import { EUROPE_BOX } from "../../../lib/flight-files";
import { CLOUD_BASE, CLOUD_TOP } from "../../../lib/flight-plan";

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

const HEAD = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
#define PI 3.14159265359
`;

export const FULL_VERTEX = `${HEAD}in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}`;

// Light and air, shared by everything that is drawn.
const LIGHT = /* glsl */ `
uniform vec3 uSun;
uniform float uAir;      // height in which the air thins out to a third
uniform float uExposure;
// Vertical optical depth of clean air and of haze.
const vec3 RAY=vec3(.0580,.1350,.3310);
const vec3 MIE=vec3(.030);
const vec3 SUN=vec3(1.,.965,.91)*5.2;

// Air between a point and the sun, against straight up (after Schueler).
float airMass(float x,float mu){
  float c=sqrt(1.5707963*x);
  if(mu>=0.)return c/((c-1.)*mu+1.);
  float s=sqrt(max(0.,1.-mu*mu));
  float x0=max(s*x,1.);
  return min(1e4,2.*sqrt(1.5707963*x0)*exp(min(x-x0,9.))-c/(1.-(c-1.)*mu));
}
vec3 sunAt(vec3 p){
  float r=length(p);float h=max(r-1.,0.);
  float m=exp(-h/uAir)*airMass(r/uAir,dot(p,uSun)/r);
  // More green is lost than clean air takes: the ozone, or dusk turns lime.
  vec3 c=exp(-min(m,90.)*(vec3(.096,.285,.560)+MIE*1.6));
  // Never a pure red: light from the rest of the sky comes along.
  return max(c,c.r*vec3(1.,.44,.21));
}
// Light from the whole sky, by the height of the sun.
vec3 skyLight(float mu){
  float day=smoothstep(-.16,.4,mu);
  float dusk=exp(-pow((mu-.02)/.16,2.));
  return vec3(.34,.50,.80)*day+vec3(.300,.175,.115)*dusk+vec3(.0060,.0135,.040);
}
float hg(float c,float g){float g2=g*g;return (1.-g2)/pow(1.+g2-2.*g*c,1.5);}

// Light the air itself sends along a ray, and what it lets through.
vec3 air(vec3 ro,vec3 rd,float t0,float t1,int n,float jitter,out vec3 through){
  through=vec3(1.);
  float top=1.+uAir*7.;
  float b=dot(ro,rd);
  float d=b*b-dot(ro,ro)+top*top;
  if(d<=0.)return vec3(0.);
  d=sqrt(d);
  t0=max(t0,-b-d);t1=min(t1,-b+d);
  if(t1<=t0)return vec3(0.);
  float c=dot(rd,uSun);
  float pr=.75*(1.+c*c);
  float pm=hg(c,.76)*.8+hg(c,.93)*.12;
  vec3 light=vec3(0.),depth=vec3(0.);
  // Half of the samples close to the lowest point of the ray, where the air is.
  float low=clamp(-b,t0,t1);
  float da=low-t0,db=t1-low;
  float n2=float(n);
  float share=da/(da+db);
  float na=da>1e-6?clamp(floor(n2*sqrt(share)/(sqrt(share)+sqrt(1.-share))+.5),1.,n2):0.;
  if(db<=1e-6)na=n2;
  float nb=n2-na;
  for(int i=0;i<n;i++){
    float k=float(i);float t,dt;
    if(k<na){float u0=1.-k/na,u1=1.-(k+1.)/na,u=1.-(k+jitter)/na;t=low-da*u*u;dt=da*(u0*u0-u1*u1);}
    else{float j=k-na;float u0=j/nb,u1=(j+1.)/nb,u=(j+jitter)/nb;t=low+db*u*u;dt=db*(u1*u1-u0*u0);}
    vec3 p=ro+rd*t;float h=max(length(p)-1.,0.);
    float dr=exp(-h/uAir)/uAir*dt;
    float dm=exp(-h/(uAir*.3))/(uAir*.3)*dt;
    vec3 od=(RAY*dr+MIE*dm)*.42;
    vec3 tr=exp(-(depth+od*.5));
    vec3 s=sunAt(p);
    float mu=dot(p,uSun)/length(p);
    light+=tr*(s*SUN*(RAY*dr*pr+MIE*dm*pm)*.52+od*skyLight(mu)*.5)*.40;
    depth+=od;
  }
  through=exp(-depth);
  return light;
}

float dither(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// Film curve (after Narkowicz), then to screen values, then a grain finer than
// one step of the screen, so the sky shows no bands.
vec3 film(vec3 c){
  c*=uExposure;
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.12);
  c=max(c,0.);
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
}
`;

// The ray of a pixel. uCentre is where straight ahead lies, uTan the slope per
// device pixel: the first frame matches the globe on the page, wherever it is.
const RAY = /* glsl */ `
uniform vec3 uCam;
uniform float uHeight;   // of the camera over the ground: |uCam|-1 is too coarse
uniform vec3 uRight,uUp,uAhead;
uniform vec2 uCentre;
uniform float uTan;
vec3 rayOf(vec2 px){return normalize(uAhead+uRight*((px.x-uCentre.x)*uTan)+uUp*((px.y-uCentre.y)*uTan));}
// Distances to a sphere of radius 1+h around the earth's middle.
bool shell(vec3 rd,float h,out float a,out float b){
  float k=dot(uCam,rd);
  float c=(uHeight-h)*(2.+uHeight+h);
  float d=k*k-c;
  if(d<0.)return false;
  d=sqrt(d);
  // The stable form of the two roots.
  float q=k>0.?-k-d:-k+d;
  float r=abs(q)>1e-12?c/q:0.;
  a=min(q,r);b=max(q,r);
  return true;
}
vec2 mapOf(vec3 n){return vec2(atan(-n.z,n.x)/(2.*PI)+.5,.5-asin(clamp(n.y,-1.,1.))/PI);}
`;

// How cloudy it is over a point: the satellite's clouds, with a closed bank over
// both ends of the route, for the climb and the descent.
const COVER = /* glsl */ `
uniform sampler2D tClouds;
uniform sampler3D tNoise;
uniform vec3 uFrom,uTo;
uniform vec2 uBank;      // how thick the bank is at either end
uniform mat3 uDrift;     // the near clouds travel along with the plane
float cover(vec3 n,float lod){
  float c=textureLod(tClouds,mapOf(n),lod).r;
  c=smoothstep(.10,.86,c);
  // Ragged at the edge, as weather is.
  float w=(textureLod(tNoise,n*5.3,0.).a-.5)*.16+(textureLod(tNoise,n*17.,0.).a-.5)*.05;
  float a=1.-smoothstep(.0,.13,distance(n,uFrom)+w);
  float b=1.-smoothstep(.0,.13,distance(n,uTo)+w);
  return clamp(max(c,max(a*uBank.x,b*uBank.y)),0.,1.);
}
`;

// 64 cubed, repeating: r billows, g and b finer cells, a soft waves.
export const NOISE_FRAGMENT = /* glsl */ `${HEAD}
uniform float uSlice;out vec4 outColor;
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float cells(vec3 p,float n){
  p*=n;vec3 i=floor(p),q=fract(p);float d=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(x,y,z);vec3 o=hash3(mod(i+g,n)+n*7.);vec3 r=g+o-q;d=min(d,dot(r,r));}
  return 1.-sqrt(d);
}
float waves(vec3 p,float n){
  p*=n;vec3 i=floor(p),q=fract(p);vec3 u=q*q*q*(q*(q*6.-15.)+10.);float s=0.;
  for(int x=0;x<=1;x++)for(int y=0;y<=1;y++)for(int z=0;z<=1;z++){
    vec3 g=vec3(x,y,z);vec3 h=hash3(mod(i+g,n)+n*3.)*2.-1.;
    vec3 w=mix(1.-u,u,g);s+=dot(h,q-g)*w.x*w.y*w.z;}
  return s;
}
void main(){
  vec3 p=vec3(gl_FragCoord.xy/64.,uSlice);
  float w=waves(p,4.)+.5*waves(p,8.)+.25*waves(p,16.);
  float c1=cells(p,4.),c2=cells(p,8.),c3=cells(p,16.);
  float b=c1*.625+c2*.25+c3*.125;
  float pw=clamp(w*.62+.5,0.,1.);
  // Billows: waves lifted by the cells.
  float r=clamp((pw-(1.-b)*.55)/(1.-(1.-b)*.55),0.,1.);
  outColor=vec4(mix(r,b,.45),c2*.6+c3*.4,cells(p,13.)*.6+cells(p,26.)*.4,clamp(w*.8+.5,0.,1.));
}`;

export const EARTH_FRAGMENT = /* glsl */ `${HEAD}${LIGHT}${RAY}${COVER}
out vec4 outColor;
uniform sampler2D tEarth,tEurope,tNight,tRelief,tLand,tNear;
uniform vec2 uSize;
uniform float uNear;     // 1 while the near clouds are drawn on their own
uniform float uReach;    // how far those go
uniform float uReveal;   // how far the real earth has spread, in radians
uniform vec4 uFrame;     // of the globe on the page: left, bottom, width, height
uniform mat3 uView;
uniform float uHaze;
uniform vec3 uPaper;

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),g=fract(p);g=g*g*(3.-2.*g);return mix(mix(hash(i),hash(i+vec2(1.,0.)),g.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),g.x),g.y);}

// The globe as it is drawn on the page (createGlobe in engine.ts), number by number.
vec3 drawn(vec3 n){
  vec2 uv=mapOf(n);uv.y=1.-uv.y;
  float m=texture(tLand,uv).r;float fw=max(fwidth(m),.002);
  float land=smoothstep(.9-fw,.9+fw,m);float lat=abs(uv.y-.5)*2.;
  vec3 sea=mix(vec3(.47,.68,.78),vec3(.74,.87,.88),smoothstep(0.,.85,m)*.9);
  vec3 ld=mix(vec3(.94,.88,.73),vec3(.80,.84,.66),smoothstep(.35,.65,vnoise(uv*vec2(44.,22.)+3.)));
  ld=mix(ld,vec3(.97,.96,.93),smoothstep(.7,.84,lat));
  vec3 c=mix(sea,ld,land);
  float ol=1.-smoothstep(.6,1.7,abs(m-.9)/fw);c=mix(c,vec3(.56,.41,.31),ol*.7);
  vec2 gq=uv*vec2(24.,12.);vec2 gd=abs(fract(gq-.5)-.5)/max(fwidth(gq),vec2(1e-5));
  c=mix(c,vec3(1.),(1.-min(min(gd.x,gd.y),1.))*.17*(1.-land*.6));
  c*=.95+.09*(vnoise(uv*vec2(360.,180.))*.5+vnoise(uv*vec2(1440.,720.))*.5);
  vec3 v=uView*n;
  return c*(.76+.32*max(dot(v,normalize(vec3(-.4,.5,.75))),0.))*mix(.78,1.,smoothstep(0.,.55,v.z));
}

vec3 ground(vec3 n,vec3 rd,float t,float pixel){
  // The patch of ground under one pixel: long in the direction one looks.
  vec3 east=normalize(vec3(n.z,0.,-n.x)+vec3(1e-7,0.,0.));vec3 north=cross(n,east);
  float facing=max(-dot(n,rd),.02);
  vec3 along=normalize(rd+n*(-dot(n,rd))+east*1e-5);
  vec3 across=cross(n,along);
  float cl=max(length(n.xz),.02);
  vec2 k=vec2(1./(2.*PI*cl),-1./PI);
  vec2 ga=vec2(dot(along,east),dot(along,north))*k*(t*pixel/facing);
  vec2 gb=vec2(dot(across,east),dot(across,north))*k*(t*pixel);
  vec2 uv=mapOf(n);
  vec3 c=textureGrad(tEarth,uv,ga,gb).rgb;
  vec2 box=vec2((uv.x-${f((EUROPE_BOX.west + 180) / 360)})*${f(360 / (EUROPE_BOX.east - EUROPE_BOX.west))},(uv.y-${f((90 - EUROPE_BOX.north) / 180)})*${f(180 / (EUROPE_BOX.north - EUROPE_BOX.south))});
  vec2 edge=min(box,1.-box);
  float inside=smoothstep(0.,.05,min(edge.x,edge.y));
  if(inside>0.){
    vec2 s=vec2(${f(360 / (EUROPE_BOX.east - EUROPE_BOX.west))},${f(180 / (EUROPE_BOX.north - EUROPE_BOX.south))});
    c=mix(c,textureGrad(tEurope,box,ga*s,gb*s).rgb,inside);
  }
  // Relief: the slope of the land against the light.
  vec2 e=vec2(1.2/4096.,1.2/2048.);
  float h0=textureGrad(tRelief,uv,ga,gb).r;
  float hx=textureGrad(tRelief,uv+vec2(e.x,0.),ga,gb).r-textureGrad(tRelief,uv-vec2(e.x,0.),ga,gb).r;
  float hy=textureGrad(tRelief,uv-vec2(0.,e.y),ga,gb).r-textureGrad(tRelief,uv+vec2(0.,e.y),ga,gb).r;
  float sea=1.-smoothstep(.05,.2,h0);
  float foot=t*pixel/sqrt(facing);
  // Finer than the satellite saw: broken fields and woods, waves on the sea.
  float f1=1.-smoothstep(.0008,.004,foot),f2=1.-smoothstep(.00025,.0012,foot);
  vec4 n1=textureLod(tNoise,n*34.,max(0.,log2(foot*34.*64.)));
  vec4 n2=textureLod(tNoise,n*127.,max(0.,log2(foot*127.*64.)));
  float rough=(n1.g-.5)*.55*f1+(n2.b-.5)*.6*f2;
  vec3 slope=(east*hx/cl+north*hy)*(1.-sea)*2.2;
  slope+=(east*(n1.a-.5)+north*(n1.r-.5))*(1.-sea)*.35*f1;
  vec3 m=normalize(n-slope);
  float mu=dot(n,uSun);
  vec3 sun=sunAt(n*1.0005)*SUN;
  float lit=max(dot(m,uSun),0.)*smoothstep(-.02,.06,mu);
  // Shadows of the clouds, a little away from the sun, soft.
  float shade=cover(normalize(n+uSun*.011),1.5);
  lit*=1.-.62*shade*smoothstep(.02,.2,mu);
  c=pow(c,vec3(.95))*vec3(1.12,1.02,.92)*2.3;
  c*=1.+rough*(1.-sea*.75);
  vec3 col=c*(sun*lit*.32+skyLight(mu)*.34*(1.-.3*shade));
  // The sun on the sea: a broad path of light, broken by the waves.
  vec3 v=-rd;
  vec3 w=normalize(n+(east*(n1.a-.5+(n2.a-.5)*.7)+north*(n1.g-.5+(n2.g-.5)*.7))*.10);
  vec3 hv=normalize(v+uSun);
  float nh=max(dot(w,hv),0.);
  float a2=.028;float dn=nh*nh*(a2-1.)+1.;
  float fr=.02+.98*pow(1.-max(dot(v,hv),0.),5.);
  float glint=a2/(PI*dn*dn)*fr*smoothstep(-.03,.08,mu)*(1.-.85*shade);
  float grazing=pow(1.-max(dot(n,v),0.),5.);
  col+=sea*(sun*min(glint,2.5)*.75+skyLight(mu)*grazing*.45);
  // Towns after dark.
  float dark=1.-smoothstep(-.13,.05,mu);
  if(dark>0.){
    float town=textureGrad(tNight,uv,ga,gb).r;
    float spark=mix(1.,.35+2.1*smoothstep(.45,.8,n2.g)*(.5+n1.g),f2*.8);
    town=pow(town,1.7)*1.25*spark*(1.-.75*cover(n,1.));
    col+=vec3(1.,.62,.27)*town*dark*1.15+vec3(1.,.85,.6)*pow(town,3.)*dark*.9;
    col+=dot(c,vec3(.3,.5,.2))*vec3(.006,.012,.028)*dark;
  }
  return col;
}

// The clouds as the satellite saw them: with their own light side and dark side.
vec4 farClouds(vec3 rd,float pixel,float hit){
  float a,b;
  if(!shell(rd,${f((CLOUD_BASE + CLOUD_TOP) / 2)},a,b))return vec4(0.);
  float t=a>0.?a:b;
  // From below or beyond the edge the far side would show through the earth.
  if(t<=0.||(hit>0.&&t>hit))return vec4(0.);
  float w=uNear>0.?mix(1.,smoothstep(uReach*.55,uReach*.95,t),uNear):1.;
  if(w<=0.)return vec4(0.);
  vec3 n=normalize(uCam+rd*t);
  float facing=max(abs(dot(n,rd)),.05);
  float foot=t*pixel/facing;
  float lod=max(0.,log2(foot*2048./(2.*PI)));
  float c=cover(n,lod);
  if(c<=.002)return vec4(0.);
  float f1=1.-smoothstep(.003,.02,foot),f2=1.-smoothstep(.0008,.005,foot);
  vec3 q=uDrift*n;
  vec4 n1=textureLod(tNoise,n*11.,max(0.,log2(foot*11.*64.)));
  vec4 n2=textureLod(tNoise,q*43.,max(0.,log2(foot*43.*64.)));
  float grain=(n1.r-.45)*.8*f1+(n2.r-.45)*.75*f2;
  float d=clamp(c+grain*(1.-c*.45)*step(.01,c)*smoothstep(0.,.25,c),0.,1.);
  float toSun=cover(normalize(n+uSun*.006),lod);
  float mu=dot(n,uSun);
  float relief=clamp(.5+(d-toSun)*1.1+(n2.r-.45)*.6*f2,0.,1.);
  vec3 col=sunAt(n*1.012)*SUN*smoothstep(-.06,.12,mu)*mix(.10,.30,relief)*mix(.55,1.,smoothstep(0.,.4,mu))
    +skyLight(mu)*mix(.30,.46,relief);
  return vec4(col,smoothstep(.02,.72,d)*.95*w);
}

vec3 stars(vec3 d){
  vec3 q=abs(d);vec2 p=q.y>q.x&&q.y>q.z?d.xz/q.y:q.x>q.z?d.yz/q.x:d.xy/q.z;
  p*=70.;vec2 i=floor(p);float r=hash(i+q.zx*0.);vec2 o=vec2(hash(i+7.),hash(i+13.))*.6+.2;
  float s=step(.90,r)*smoothstep(.10,0.,length(fract(p)-o));
  return vec3(.8,.88,1.)*s*(.15+.85*hash(i+31.));
}

void main(){
  vec2 px=gl_FragCoord.xy;
  vec3 rd=rayOf(px);
  float a,b;
  bool meets=shell(rd,0.,a,b)&&a>0.;
  float t=meets?a:1e3;
  float near=dot(uCam,rd)<0.?-dot(uCam,rd):0.;
  vec3 low=uCam+rd*(meets?t:near);
  vec3 n=normalize(low);
  float real=1.;
  if(uReveal<2.6){
    // From the middle of what one sees outwards, like water through paper.
    float edge=acos(clamp(dot(n,normalize(uCam)),-1.,1.))+(textureLod(tNoise,n*1.7,0.).r-.45)*.9+(meets?0.:.35);
    real=1.-smoothstep(uReveal-.45,uReveal,edge);
  }
  vec3 shown=vec3(0.);
  if(real>0.){
    vec3 through;
    vec3 light=air(uCam,rd,0.,t,14,.5,through);
    vec3 col=vec3(0.);
    if(meets)col=ground(n,rd,t,uTan);
    else{
      float c=dot(rd,uSun);
      col=SUN*(smoothstep(.99985,.99997,c)*60.+.6*pow(max(c,0.),1800.));
      col+=stars(rd)*.10*(1.-smoothstep(-.12,.02,dot(normalize(uCam),uSun)));
    }
    vec4 far=farClouds(rd,uTan,meets?t:-1.);
    col=mix(col,far.rgb,far.a);
    col=col*through+light;
    // A veil of glare around the sun, over sky and earth alike.
    col+=sunAt(uCam)*SUN*(.05*pow(max(dot(rd,uSun),0.),24.)+.10*pow(max(dot(rd,uSun),0.),260.));
    if(uNear>0.){
      vec2 uv=px/uSize;vec2 s=1.05/vec2(textureSize(tNear,0));
      vec4 v=(texture(tNear,uv+s*vec2(1.,.4))+texture(tNear,uv+s*vec2(-.4,1.))+texture(tNear,uv+s*vec2(-1.,-.4))+texture(tNear,uv+s*vec2(.4,-1.)))*.25;
      col=mix(col,col*(1.-v.a)+v.rgb,uNear);
    }
    shown=film(col);
  }
  if(real<1.){
    vec3 paper;
    float sky=clamp((px.y-uFrame.y)/uFrame.w,0.,1.);
    paper=mix(vec3(.965,.941,.890),vec3(.718,.843,.910),sky);
    if(meets)paper=drawn(n);
    else{
      float k=length(low)/1.09;
      if(k<1.)paper=mix(paper,vec3(.96,.985,1.),pow(clamp(sqrt(1.-k*k)/.42,0.,1.),1.7)*.6);
    }
    shown=mix(paper,shown,real);
  }
  shown=mix(shown,uPaper,uHaze);
  outColor=vec4(shown+(dither(px)-.5)/255.,1.);
}`;

// The clouds around the camera, in three dimensions. Two pictures at once: all of
// them, and only those in front of the plane.
export const CLOUD_FRAGMENT = /* glsl */ `${HEAD}${LIGHT}${RAY}${COVER}
layout(location=0) out vec4 outAll;
layout(location=1) out vec4 outFront;
uniform vec2 uGrain;     // moves the grain from frame to frame
uniform float uScale;    // screen pixels per pixel of this picture
uniform int uSteps;
uniform float uReach;
uniform float uPlane;    // distance to the plane
const float LO=${f(CLOUD_BASE)},HI=${f(CLOUD_TOP)};
float thick(vec3 p,float c,float lod,bool fine){
  float r=length(p);float h=(r-1.-LO)/(HI-LO);
  if(h<=0.||h>=1.||c<=.01)return 0.;
  vec3 q=uDrift*p;
  float base=textureLod(tNoise,q*23.,lod).r*.72+textureLod(tNoise,q*61.+.37,lod+1.).r*.28;
  // Flat below, round above, higher where it is cloudier.
  float heap=textureLod(tNoise,q*9.,lod).r;
  float top=mix(.30,1.,clamp(c*.55+(heap-.28)*1.25,0.,1.));
  float shape=smoothstep(0.,.12,h)*(1.-smoothstep(top*.45,top,h));
  float d=base*shape-(1.-c*.94)*.62;
  if(d<=0.)return 0.;
  if(fine){
    vec3 e=textureLod(tNoise,q*190.,lod+1.5).gba;
    d-=(1.-(e.x*.6+e.y*.4))*.27*(1.-smoothstep(.0,.50,d));
  }
  return clamp(d*2.7,0.,1.);
}
void main(){
  outAll=vec4(0.);outFront=vec4(0.);
  vec2 px=gl_FragCoord.xy*uScale;
  vec3 rd=rayOf(px);
  float a,b,g0,g1,l0,l1;
  bool ground=shell(rd,0.,g0,g1)&&g0>0.;
  if(!shell(rd,HI,a,b)||b<=0.)return;
  float t0=max(a,0.),t1=b;
  if(shell(rd,LO,l0,l1)){
    if(uHeight>LO){if(l0>0.)t1=min(t1,l0);}
    else t0=max(t0,l1);
  }
  if(ground)t1=min(t1,g0);
  t1=min(t1,uReach);
  if(t1<=t0)return;
  float jitter=fract(dither(gl_FragCoord.xy+uGrain*61.)+uGrain.x);
  float cs=dot(rd,uSun);
  float phase=hg(cs,.62)*.55+hg(cs,-.18)*.45+hg(cs,.92)*.05;
  vec3 mid=uCam+rd*min(t0+.01,t1);
  float mu=dot(normalize(mid),uSun);
  vec3 sun=sunAt(normalize(mid)*(1.+HI))*SUN;
  vec3 sky=skyLight(mu);
  float t=t0,alpha=0.,dist=0.;vec3 light=vec3(0.);
  // From high above the layer is thin along the ray: never step right through it.
  float most=(t1-t0)*2.2/float(uSteps);
  float st=min(most,(.0006+t*.030)*(56./float(uSteps)));
  t+=st*jitter;
  bool passed=false;
  int close=0;
  for(int i=0;i<uSteps;i++){
    if(t>t1||alpha>.985)break;
    if(!passed&&t>uPlane){passed=true;outFront=vec4(light,alpha);}
    vec3 p=uCam+rd*t;
    vec3 n=normalize(p);
    float lod=max(0.,log2(t*uTan*uScale*23.*64.));
    float c=cover(n,1.);
    float d=thick(p,c,lod,true);
    // The first touch of a cloud: one step back, then on with small ones.
    if(d>.001&&close==0&&i>0){close=6;t-=st*.8;st*=.22;continue;}
    if(d>.001){
      float od=(thick(p+uSun*.0011,c,lod+1.,true)*.0016+thick(p+uSun*.0030,c,lod+1.,false)*.0026+thick(p+uSun*.0068,c,lod+2.,false)*.0050)*1150.;
      float h=clamp((length(p)-1.-LO)/(HI-LO),0.,1.);
      // Light that finds its way in from above is kept out by what lies on top.
      float open=exp(-2.1*thick(p+n*.0015,c,lod+1.,false));
      float beam=exp(-od)*phase*1.15+(exp(-od*.22)*.26+exp(-od*.035)*.07)*mix(.45,1.,open);
      vec3 e=sun*beam*.40*smoothstep(-.07,.10,mu)+sky*mix(.14,.46,h)*mix(.55,1.,open);
      float s=1.-exp(-d*st*900.);
      s*=1.-smoothstep(uReach*.6,uReach,t);
      light+=(1.-alpha)*s*e;dist+=(1.-alpha)*s*t;alpha+=(1.-alpha)*s;
    }
    st=min(most,(.0006+t*.030)*(56./float(uSteps)))*(close>0?.22+.12*float(6-close):1.);
    if(close>0){if(d>.001)close=max(close-1,1);else close=0;}
    t+=st;
  }
  if(!passed)outFront=vec4(light,alpha);
  if(alpha>.001){
    // The air between here and the cloud.
    vec3 through;vec3 veil=air(uCam,rd,0.,dist/alpha,4,.5,through);
    outAll=vec4(light*through+veil*alpha,alpha);
    vec3 nearVeil=veil*clamp(uPlane/(dist/alpha),0.,1.);
    outFront=vec4(outFront.rgb+nearVeil*outFront.a*.5,outFront.a);
  }
}`;

// --- The plane -------------------------------------------------------------

const PLANE_VERTEX_BODY = /* glsl */ `
in vec3 position;in vec3 normal;in vec2 uv;in float part;in float flex;
uniform float uFlex;
vec3 bent(){return position+vec3(0.,uFlex*flex*flex,0.);}
`;

export const PLANE_VERTEX = /* glsl */ `${HEAD}${LIGHT}${PLANE_VERTEX_BODY}
uniform mat4 uModel,uProject,uShade;
uniform vec3 uWhere;     // the plane, for the light of the sun there
out vec3 vPos,vNormal,vLocal;out vec2 vUv;out float vPart;out vec4 vShade;flat out vec3 vSun;flat out float vMu;
void main(){
  vec3 p=bent();
  vec4 w=uModel*vec4(p,1.);          // relative to the camera, in plane lengths
  vPos=w.xyz;vLocal=position;vUv=uv;vPart=part;
  vNormal=mat3(uModel)*(normal+vec3(0.,0.,0.));
  vShade=uShade*vec4(p,1.);
  vSun=sunAt(uWhere)*SUN;vMu=dot(normalize(uWhere),uSun);
  gl_Position=uProject*w;
}`;

export const SHADE_VERTEX = /* glsl */ `${HEAD}${PLANE_VERTEX_BODY}uniform mat4 uShade;void main(){gl_Position=uShade*vec4(bent(),1.);}`;
export const SHADE_FRAGMENT = `${HEAD}out vec4 outColor;void main(){outColor=vec4(1.);}`;

export const PLANE_FRAGMENT = /* glsl */ `${HEAD}${LIGHT}
in vec3 vPos,vNormal,vLocal;in vec2 vUv;in float vPart;in vec4 vShade;flat in vec3 vSun;flat in float vMu;
out vec4 outColor;
uniform highp sampler2DShadow tShade;uniform sampler2D tFront;
uniform vec2 uSize;
uniform vec3 uUpHere;
uniform vec3 uBounce;    // light thrown back by the clouds and the ground below
uniform float uHaze,uNear;
uniform vec3 uPaper;
float lit(vec3 n){
  vec3 q=vShade.xyz*.5+.5;q.z-=.0035;
  float s=0.;vec2 e=vec2(1./1024.);
  for(int x=0;x<=1;x++)for(int y=0;y<=1;y++){
    vec2 o=(vec2(x,y)-.5)*1.6;
    s+=texture(tShade,vec3(q.xy+o*e,q.z));
  }
  return s*.25;
}
// What a polished skin mirrors: dark blue above, bright at the horizon, clouds below.
vec3 mirror(vec3 d){
  float h=dot(d,uUpHere);vec3 sky=skyLight(vMu);
  vec3 rim=sky*1.25+vSun*.10*smoothstep(-.1,.3,vMu);
  return h>0.?mix(rim,sky*.55,smoothstep(0.,.55,h)):mix(rim,uBounce,smoothstep(0.,-.25,h));
}
void main(){
  vec3 n=normalize(vNormal);vec3 v=normalize(-vPos);
  if(dot(n,v)<0.)n=-n;
  vec3 base=vec3(.60,.60,.595);float gloss=.16,metal=0.,glow=0.;
  int part=int(vPart+.5);
  vec3 q=vLocal;
  float px=max(fwidth(q.z),fwidth(q.y));
  if(part==0){
    // Body: white above, a light grey belly, the tail in the colour of the app.
    float ang=atan(q.x,q.y)/PI;           // 0 on top, 1 below
    float side=abs(ang);
    base=mix(base,vec3(.50,.52,.55),smoothstep(.655,.66+px*20.,side));
    float sweep=q.z+.335+q.y*1.15;
    base=mix(base,vec3(.450,.120,.050),1.-smoothstep(-px,px,sweep));
    base=mix(base,vec3(.80,.63,.38),smoothstep(-px,px,sweep)*(1.-smoothstep(-px,px,sweep-.011)));
    // Cabin windows in one row, doors, and the panes of the cockpit.
    float row=1.-smoothstep(.0034,.0034+px,abs(q.y-.0125));
    float each=abs(fract(q.z/.0098)-.5)*.0098;
    float pane=row*(1.-smoothstep(.0021,.0021+px,each))*step(-.335,q.z)*step(q.z,.395);
    float doors=0.;
    for(int i=0;i<4;i++){
      float z=i==0?.372:i==1?.205:i==2?-.075:-.302;
      vec2 e=abs(vec2(q.z-z,q.y-.006))-vec2(.0085,.0165);
      float box=max(e.x,e.y);
      pane*=smoothstep(0.,px,box);
      doors=max(doors,1.-smoothstep(.0006,.0006+px,abs(box)));
    }
    base=mix(base,base*.62,doors*step(0.,.03-abs(q.y-.006)));
    float far=smoothstep(.004,.012,px);
    pane=mix(pane,row*.42*step(-.335,q.z)*step(q.z,.395),far);
    float cock=smoothstep(.4635,.4635+px,q.z+max(0.,.012-q.y)*.2)*(1.-smoothstep(.4835-px,.4835,q.z+(q.y-.012)*.5))*smoothstep(.0085-px,.0085,q.y)*(1.-smoothstep(.0245,.0245+px,q.y+abs(q.x)*.12));
    cock*=smoothstep(.0006,.0006+px,abs(abs(q.x)-.0125))*smoothstep(.0006,.0006+px,abs(q.x));
    float glass=max(pane,cock);
    base=mix(base,vec3(.012,.016,.022),glass);gloss=mix(gloss,.05,glass);
    glow=pane*(1.-smoothstep(-.02,.16,vMu));
    // Joints between the panels, only from close by.
    float joint=1.-smoothstep(.0003,.0003+px,abs(fract(q.z/.052)-.5)*.052);
    base*=1.-.10*joint*(1.-smoothstep(.0008,.002,px));
  }else if(part==1){
    base=vec3(.40,.415,.44);gloss=.24;
    float dx=fwidth(vUv.x);
    // The bare edge in front, flaps and spoilers behind.
    base=mix(vec3(.72,.73,.75),base,smoothstep(.045,.045+dx,vUv.x));
    float line=1.-smoothstep(.003,.003+dx,abs(vUv.x-.70));
    float dy=fwidth(vUv.y);
    float cut=0.;
    cut=max(cut,1.-smoothstep(.0015,.0015+dy,abs(vUv.y-.33)));
    cut=max(cut,1.-smoothstep(.0015,.0015+dy,abs(vUv.y-.62)));
    cut=max(cut,1.-smoothstep(.0015,.0015+dy,abs(vUv.y-.80)));
    base*=1.-.38*max(line*step(vUv.y,.80)*step(.10,vUv.y),cut*step(.70,vUv.x));
    base=mix(base,vec3(.450,.120,.050),smoothstep(.925,.925+dy,vUv.y));
  }else if(part==2){
    base=vec3(.450,.120,.050);
    base=mix(vec3(.66,.67,.70),base,smoothstep(.05,.05+fwidth(vUv.x),vUv.x));
    base*=1.-.28*(1.-smoothstep(.003,.003+fwidth(vUv.x),abs(vUv.x-.70)));
  }else if(part==3){base=vec3(.74,.74,.75);gloss=.2;metal=1.;}
  else if(part==4){base=vec3(.022,.023,.026);gloss=.42;}
  else if(part==5){base=vec3(.20,.19,.18);gloss=.34;metal=1.;}
  float nl=dot(n,uSun);
  float s=nl>0.?lit(n):0.;
  float up=dot(n,uUpHere);
  vec3 sky=skyLight(vMu);
  // White paint in the shade: the blue of the sky, but no more than the eye keeps.
  vec3 around=mix(uBounce,mix(sky,vec3(dot(sky,vec3(.33))),.45)*1.15,smoothstep(-.7,.8,up));
  vec3 col=base*(1.-metal)*(vSun*max(nl,0.)*s*.32+around*.80);
  vec3 r=reflect(-v,n);
  float nv=max(dot(n,v),1e-3);
  vec3 f0=mix(vec3(.045),base,metal);
  vec3 fr=f0+(max(vec3(1.-gloss),f0)-f0)*pow(1.-nv,5.);
  col+=mirror(r)*fr*(1.-gloss*.8);
  vec3 h=normalize(v+uSun);float nh=max(dot(n,h),0.);
  float a=gloss*gloss;float a2=a*a;float d=nh*nh*(a2-1.)+1.;
  float k=a*.5+.03;
  float vis=1./(4.*mix(max(nl,0.),1.,k)*mix(nv,1.,k));
  col+=vSun*s*max(nl,0.)*min(a2/(PI*d*d)*vis,30.)*fr*.9;
  // A little moon, or the plane would be lost in the night.
  col+=base*(1.-metal*.5)*vec3(.030,.040,.062)*(.6+.4*up)*(1.-smoothstep(-.12,.04,vMu));
  col+=vec3(1.,.72,.40)*glow*.55;
  if(uNear>0.){
    vec4 c=texture(tFront,gl_FragCoord.xy/uSize)*uNear;
    col=col*(1.-c.a)+c.rgb;
  }
  vec3 shown=mix(film(col),uPaper,uHaze);
  outColor=vec4(shown+(dither(gl_FragCoord.xy)-.5)/255.,1.);
}`;

// Two trails of ice behind the engines, along the route and round the earth.
export const TRAIL_VERTEX = /* glsl */ `${HEAD}${LIGHT}
in vec3 position;        // share along the trail, side -1 or 1, which engine
uniform mat4 uProject;
uniform vec3 uPlaneAt,uBack,uUpHere,uSide,uWhere;
uniform float uLength,uClimb,uRound;
uniform vec3 uEngine;    // side, height, behind
out vec2 vAt;flat out vec3 vSun;flat out float vMu;
void main(){
  float d=position.x*position.x*uLength;
  // Down with the curve of the earth, and with the climb behind it.
  vec3 c=uPlaneAt+uBack*(d+uEngine.z)+uUpHere*(uEngine.y-d*d*.5*uRound-uClimb*d)+uSide*position.z*uEngine.x*mix(1.,.55,smoothstep(0.,14.,d));
  vec3 dir=normalize(uBack-uUpHere*(d*uRound+uClimb));
  vec3 side=normalize(cross(dir,c));
  float w=.006+.030*(1.-exp(-d*.30))+.0035*d;
  vAt=vec2(d,position.y);
  vSun=sunAt(uWhere)*SUN;vMu=dot(normalize(uWhere),uSun);
  gl_Position=uProject*vec4(c+side*position.y*w,1.);
}`;
export const TRAIL_FRAGMENT = /* glsl */ `${HEAD}${LIGHT}
in vec2 vAt;flat in vec3 vSun;flat in float vMu;out vec4 outColor;
uniform sampler3D tNoise;uniform sampler2D tFront;uniform vec2 uSize;
uniform float uLength,uShow,uFlow,uNear;
void main(){
  float r=abs(vAt.y);
  vec4 n=texture(tNoise,vec3((vAt.x-uFlow)*.35,vAt.y*.22+.3,.2));
  float body=1.-smoothstep(.25,1.,r+(.55-n.r)*.8*smoothstep(0.,2.,vAt.x));
  float a=body*smoothstep(.0,.55,vAt.x)*exp(-vAt.x/uLength*3.2)*(1.-smoothstep(uLength*.8,uLength,vAt.x))*uShow;
  vec3 col=vSun*.30*smoothstep(-.08,.1,vMu)*mix(.75,1.05,vAt.y*.5+.5)+skyLight(vMu)*.62;
  if(uNear>0.)a*=1.-texture(tFront,gl_FragCoord.xy/uSize).a*uNear;
  outColor=vec4(film(col),a*.82);
}`;

// Lights of the plane: a hard point with a soft ring of glare.
export const LAMP_VERTEX = /* glsl */ `${HEAD}
in vec3 position;in vec3 color;in vec3 kind;   // size, flash phase (<0 steady), flex
uniform mat4 uModel,uProject;uniform float uPx,uTime,uDark,uFlex;
out vec3 vColor;
void main(){
  vec3 p=position;p.y+=uFlex*kind.z*kind.z;
  gl_Position=uProject*(uModel*vec4(p,1.));gl_Position.z-=.0006*gl_Position.w;
  float on=1.;
  if(kind.y>=0.){float c=fract(uTime/1.15+kind.y);on=exp(-c*16.)+(kind.x>1.5?exp(-max(0.,c-.13)*22.)*step(.13,c):0.);}
  vColor=color*on*mix(.55,1.,uDark);
  gl_PointSize=uPx*kind.x*mix(.55,1.,uDark)*(.35+.65*on);
}`;
export const LAMP_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vColor;out vec4 outColor;uniform sampler2D tFront;uniform vec2 uSize;uniform float uNear,uHaze;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float a=pow(max(0.,1.-r),3.)*.55+smoothstep(.16,.04,r);
  if(uNear>0.)a*=1.-texture(tFront,gl_FragCoord.xy/uSize).a*uNear;
  outColor=vec4(vColor*a*(1.-uHaze),1.);
}`;
