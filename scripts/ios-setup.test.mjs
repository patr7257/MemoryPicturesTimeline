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
	parseTester,
	planBundle,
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

function fakeTestFlight({ app = { id: "A1" }, group = null, members = [] } = {}) {
	const state = { group, members: [...members] };
	const calls = [];
	return {
		calls,
		findApp: async () => app,
		findGroup: async () => state.group,
		createGroup: async () => {
			calls.push("create-group");
			state.group = { id: "G1" };
			return state.group;
		},
		hasTester: async (_group, email) =>
			state.members.some((m) => m.toLowerCase() === email.toLowerCase()),
		addTester: async (_group, tester) => {
			calls.push("add-tester");
			state.members.push(tester.email);
		},
	};
}

const TESTER = {
	email: "someone@example.com",
	firstName: "Some",
	lastName: "One",
};

test("testers: creates the group and adds the tester, and never logs the full address", async () => {
	const store = fakeTestFlight();
	const lines = [];
	await syncTesters({ ...store, tester: TESTER, log: (l) => lines.push(l) });
	assert.deepEqual(store.calls, ["create-group", "add-tester"]);
	for (const line of lines) {
		assert.ok(!line.includes(TESTER.email), `address printed in: ${line}`);
	}
	assert.match(lines.at(-1), /^DONE\./);
});

test("testers: a second run changes nothing", async () => {
	const store = fakeTestFlight({
		group: { id: "G1" },
		members: ["SOMEONE@example.com"],
	});
	await syncTesters({ ...store, tester: TESTER, log: () => {} });
	assert.deepEqual(store.calls, []);
});

test("testers: a missing app record is an error, not a silent pass", async () => {
	const store = fakeTestFlight({ app: null });
	await assert.rejects(
		syncTesters({ ...store, tester: TESTER, log: () => {} }),
		/no app record for dk\.patrickrobel\.memories/,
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
