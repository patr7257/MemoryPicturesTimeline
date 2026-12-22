import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { generateKeyPairSync, verify } from "node:crypto";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
	applyBundle,
	BUNDLE_ID,
	buildToken,
	CAPABILITIES,
	maskEmail,
	maskText,
	parseTester,
	planBundle,
	runTesters,
	syncTesters,
} from "./ios-setup.mjs";

const SCRIPT = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"ios-setup.mjs",
);

/** The script run as a child with no terminal and none of the secrets, plus the given phase. */
function runPhase(phase, extra = {}) {
	const env = { ...process.env, ...extra };
	delete env.ASC_KEY_ID;
	delete env.ASC_ISSUER_ID;
	delete env.ASC_KEY_P8;
	delete env.TESTFLIGHT_TESTER;
	delete env.IOS_SETUP_YES;
	if (phase === undefined) delete env.IOS_SETUP_PHASE;
	else env.IOS_SETUP_PHASE = phase;
	return spawnSync(process.execPath, [SCRIPT], {
		env,
		encoding: "utf8",
		input: "",
		timeout: 20_000,
	});
}

test("token is ES256, verifies with the key, and expires within 20 minutes", () => {
	const { privateKey, publicKey } = generateKeyPairSync("ec", {
		namedCurve: "P-256",
	});
	const pem = privateKey.export({ type: "pkcs8", format: "pem" });
	const token = buildToken({
		keyId: "ABC123DEFG",
		issuerId: "00000000-0000-0000-0000-000000000000",
		privateKeyPem: pem,
		nowSeconds: 1_793_600_000,
	});
	const [h, p, s] = token.split(".");
	const header = JSON.parse(Buffer.from(h, "base64url").toString("utf8"));
	const payload = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
	assert.deepEqual(header, { alg: "ES256", kid: "ABC123DEFG", typ: "JWT" });
	assert.equal(payload.aud, "appstoreconnect-v1");
	assert.ok(payload.exp - payload.iat <= 20 * 60);
	const ok = verify(
		"sha256",
		Buffer.from(`${h}.${p}`),
		{ key: publicKey, dsaEncoding: "ieee-p1363" },
		Buffer.from(s, "base64url"),
	);
	assert.equal(ok, true);
});

test("the bundle id is Memories and only Associated Domains is enabled", () => {
	assert.equal(BUNDLE_ID, "dk.patrickrobel.memories");
	assert.deepEqual(CAPABILITIES, ["ASSOCIATED_DOMAINS"]);
});

test("plan: nothing registered means create and enable the capability", () => {
	assert.deepEqual(planBundle(null, []), [
		{ kind: "create-bundle" },
		{ kind: "enable-capability", type: "ASSOCIATED_DOMAINS" },
	]);
});

test("plan: a registered bundle without the capability only enables it", () => {
	assert.deepEqual(planBundle({ id: "X" }, []), [
		{ kind: "enable-capability", type: "ASSOCIATED_DOMAINS" },
	]);
});

test("plan: a registered bundle with the capability has nothing to do", () => {
	assert.deepEqual(planBundle({ id: "X" }, ["ASSOCIATED_DOMAINS"]), []);
});

function fakeAppStore({ bundle = null, types = [], dropWrites = false } = {}) {
	const state = { bundle, types: [...types] };
	const calls = [];
	return {
		calls,
		findBundle: async () => state.bundle,
		capabilityTypes: async () => [...state.types],
		createBundle: async () => {
			calls.push("create");
			if (!dropWrites) state.bundle = { id: "B1" };
			return { id: "B1" };
		},
		enableCapability: async (_bundle, type) => {
			calls.push(`enable:${type}`);
			if (!dropWrites) state.types.push(type);
		},
	};
}

test("apply: registers and enables, then verifies by reading back", async () => {
	const store = fakeAppStore();
	const lines = [];
	const result = await applyBundle({
		...store,
		confirm: async () => true,
		log: (line) => lines.push(line),
	});
	assert.deepEqual(result, { ok: true });
	assert.deepEqual(store.calls, ["create", "enable:ASSOCIATED_DOMAINS"]);
	assert.match(lines.at(-1), /^DONE\./);
});

test("apply: an existing bundle with the capability is skipped without asking", async () => {
	const store = fakeAppStore({
		bundle: { id: "B1" },
		types: ["ASSOCIATED_DOMAINS"],
	});
	const result = await applyBundle({
		...store,
		confirm: async () => {
			throw new Error("nothing to confirm when everything exists");
		},
		log: () => {},
	});
	assert.deepEqual(result, { ok: true });
	assert.deepEqual(store.calls, []);
});

test("apply: nothing is written without a confirmation", async () => {
	const store = fakeAppStore();
	const result = await applyBundle({
		...store,
		confirm: async () => false,
		log: () => {},
	});
	assert.equal(result.ok, false);
	assert.deepEqual(store.calls, []);
});

test("apply: a write the read-back does not show fails", async () => {
	const store = fakeAppStore({ dropWrites: true });
	const lines = [];
	const result = await applyBundle({
		...store,
		confirm: async () => true,
		log: (line) => lines.push(line),
	});
	assert.equal(result.ok, false);
	assert.match(lines.at(-1), /FAILED: after applying/);
});

test("tester parses email,First,Last and refuses a malformed value", () => {
	assert.deepEqual(parseTester("a@b.dk,Pat,Rob"), {
		email: "a@b.dk",
		firstName: "Pat",
		lastName: "Rob",
	});
	assert.deepEqual(parseTester("a@b.dk,Pat"), {
		email: "a@b.dk",
		firstName: "Pat",
		lastName: "",
	});
	assert.equal(parseTester("not-an-email,Pat"), null);
	assert.equal(parseTester("a@b.dk"), null);
	assert.equal(parseTester(undefined), null);
});

test("an address is masked to its first letters", () => {
	assert.equal(maskEmail("someone@example.com"), "s***@e***.com");
	assert.equal(maskEmail("a@b.dk"), "a***@b***.dk");
});

const TESTER = {
	email: "someone@example.com",
	firstName: "Some",
	lastName: "One",
};

/**
 * A fake App Store Connect behind fetch for the testers phase. `testers` are the team's existing
 * beta testers, `members` the ids already in the group. Every call is recorded as "METHOD route".
 */
function fakeFetch({
	testers = [],
	members = [],
	group = true,
	failAddWith,
	failCreateWith,
} = {}) {
	const calls = [];
	const state = { testers: [...testers], members: [...members], group };
	const json = (status, body) =>
		new Response(body === undefined ? null : JSON.stringify(body), { status });
	const impl = async (url, init) => {
		const u = new URL(url);
		const method = init.method;
		calls.push(`${method} ${u.pathname}`);
		const body = init.body ? JSON.parse(init.body) : undefined;
		if (method === "GET" && u.pathname === "/v1/apps") {
			return json(200, {
				data: [{ id: "A1", attributes: { bundleId: BUNDLE_ID } }],
			});
		}
		if (method === "GET" && u.pathname === "/v1/apps/A1/betaGroups") {
			return json(200, {
				data: state.group ? [{ id: "G1", attributes: { name: "Patrick" } }] : [],
			});
		}
		if (method === "POST" && u.pathname === "/v1/betaGroups") {
			state.group = true;
			return json(201, { data: { id: "G1" } });
		}
		if (method === "GET" && u.pathname === "/v1/betaTesters") {
			const email = u.searchParams.get("filter[email]");
			return json(200, {
				data: state.testers.filter((t) => t.attributes.email === email),
			});
		}
		if (method === "GET" && u.pathname === "/v1/betaGroups/G1/betaTesters") {
			return json(200, { data: state.members.map((id) => ({ id })) });
		}
		if (
			method === "POST" &&
			u.pathname === "/v1/betaGroups/G1/relationships/betaTesters"
		) {
			if (failAddWith) return json(failAddWith.status, failAddWith.body);
			state.members.push(body.data[0].id);
			return json(204);
		}
		if (method === "POST" && u.pathname === "/v1/betaTesters") {
			if (failCreateWith) return json(failCreateWith.status, failCreateWith.body);
			state.testers.push({ id: "T-new", attributes: body.data.attributes });
			return json(201, { data: { id: "T-new" } });
		}
		throw new Error(`unexpected call ${method} ${u.pathname}`);
	};
	return { impl, calls, state };
}

const runWith = (fake) => {
	const lines = [];
	return {
		lines,
		done: runTesters({
			token: "t",
			tester: TESTER,
			fetchImpl: fake.impl,
			log: (l) => lines.push(l),
		}),
	};
};

test("testers: an existing team tester is found and added to the group, not created", async () => {
	const fake = fakeFetch({
		testers: [{ id: "T1", attributes: { email: TESTER.email } }],
	});
	const run = runWith(fake);
	await run.done;
	assert.ok(fake.calls.includes("POST /v1/betaGroups/G1/relationships/betaTesters"));
	assert.ok(!fake.calls.includes("POST /v1/betaTesters"));
	assert.deepEqual(fake.state.members, ["T1"]);
	assert.match(run.lines.at(-1), /^DONE\./);
	for (const line of run.lines) assert.ok(!line.includes(TESTER.email), line);
});

test("testers: a tester already in the group (409) counts as success", async () => {
	const fake = fakeFetch({
		testers: [{ id: "T1", attributes: { email: TESTER.email } }],
		members: ["T1"],
		failAddWith: { status: 409, body: { errors: [{ code: "ENTITY_ERROR", detail: "already there" }] } },
	});
	const run = runWith(fake);
	await run.done;
	assert.ok(!fake.calls.includes("POST /v1/betaTesters"));
	assert.match(run.lines.join("\n"), /already in Patrick/);
	assert.match(run.lines.at(-1), /^DONE\./);
});

test("testers: a 409 when the tester is not in the group falls back to creating them in it", async () => {
	const fake = fakeFetch({
		testers: [{ id: "T1", attributes: { email: TESTER.email } }],
		failAddWith: {
			status: 409,
			body: { errors: [{ code: "X", detail: "Tester(s) cannot be assigned" }] },
		},
	});
	const run = runWith(fake);
	await run.done;
	assert.ok(fake.calls.includes("POST /v1/betaTesters"));
	assert.match(run.lines.at(-1), /^DONE\./);
});

test("testers: when creating them in the group fails too, it is an error", async () => {
	const fake = fakeFetch({
		testers: [{ id: "T1", attributes: { email: TESTER.email } }],
		failAddWith: { status: 409, body: { errors: [{ code: "X", detail: "other conflict" }] } },
		failCreateWith: { status: 409, body: { errors: [{ code: "Y", detail: "still no" }] } },
	});
	await assert.rejects(runWith(fake).done, /POST \/v1\/betaTesters answered 409: Y/);
});

test("testers: an unknown tester is created in the group, and the group when missing", async () => {
	const fake = fakeFetch({ group: false });
	const run = runWith(fake);
	await run.done;
	assert.ok(fake.calls.includes("POST /v1/betaGroups"));
	assert.ok(fake.calls.includes("POST /v1/betaTesters"));
	assert.ok(!fake.calls.some((c) => c.includes("/relationships/")));
	assert.equal(fake.state.testers.at(-1).attributes.email, TESTER.email);
	for (const line of run.lines) assert.ok(!line.includes(TESTER.email), line);
});

test("testers: an Apple error containing the address comes out masked, with no query string", async () => {
	const fake = fakeFetch({
		testers: [{ id: "T1", attributes: { email: TESTER.email } }],
		failAddWith: {
			status: 400,
			body: { errors: [{ code: "BAD", detail: `Tester ${TESTER.email} cannot be added` }] },
		},
	});
	await assert.rejects(runWith(fake).done, (error) => {
		assert.ok(!error.message.includes(TESTER.email));
		assert.ok(!error.message.includes("?"));
		assert.match(error.message, /s\*\*\*@e\*\*\*\.com cannot be added/);
		return true;
	});
});

test("testers: a missing app record is an error, not a silent pass", async () => {
	await assert.rejects(
		syncTesters({
			tester: TESTER,
			findApp: async () => null,
			log: () => {},
		}),
		/no app record for dk\.patrickrobel\.memories/,
	);
});

test("maskText hides every occurrence, case-insensitively", () => {
	assert.equal(
		maskText("a Someone@Example.com b someone@example.com", "someone@example.com"),
		"a s***@e***.com b s***@e***.com",
	);
});

test("bundle phase refuses with exit 1 when the key is not in the environment", () => {
	const result = runPhase("bundle");
	assert.equal(result.status, 1);
	assert.match(
		result.stdout,
		/REFUSED: set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8/,
	);
});

test("the default phase is the bundle phase", () => {
	const result = runPhase(undefined);
	assert.equal(result.status, 1);
	assert.match(result.stdout, /REFUSED: set ASC_KEY_ID/);
});

test("testers phase refuses with exit 1 when the key or tester is not in the environment", () => {
	const result = runPhase("testers");
	assert.equal(result.status, 1);
	assert.match(result.stdout, /REFUSED: set ASC_KEY_ID.*TESTFLIGHT_TESTER/);
});

test("an unknown phase refuses instead of running the bundle phase", () => {
	const result = runPhase("signing");
	assert.equal(result.status, 1);
	assert.match(result.stdout, /REFUSED: unknown IOS_SETUP_PHASE/);
});
