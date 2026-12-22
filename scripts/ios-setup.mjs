#!/usr/bin/env node
// iOS setup through the App Store Connect API, so nothing is clicked that an API can do.
// Ported from EndoMonday's scripts/ios-setup.mjs, cut down to what Memories needs.
//
// Phase "bundle" (the default) registers the bundle id dk.patrickrobel.memories and enables the
// Associated Domains capability (passkeys and universal links need it). It skips cleanly when the
// bundle id and the capability already exist. Without it fastlane match cannot make a profile.
//
// Phase "testers" (IOS_SETUP_PHASE=testers) makes sure the internal TestFlight group "Patrick" exists
// with access to every build and that the tester is in it. The tester comes from TESTFLIGHT_TESTER
// as "email,First,Last", so no address is ever written in this repository.
//
// Run from the repo root: IOS_SETUP_PHASE=<bundle|testers> node scripts/ios-setup.mjs
//
// Inputs, never arguments, never a prompt: ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (the App Store
// Connect Team key, as CI's secrets hold it), and for the testers phase TESTFLIGHT_TESTER. The bundle
// phase shows its plan and applies it only with IOS_SETUP_YES=1 (CI sets it) or "y" on a terminal.
// It never prints the key, the Issuer ID, a token or the tester's address in full.

import { createPrivateKey, sign } from "node:crypto";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";

export const BUNDLE_ID = "dk.patrickrobel.memories";
export const BUNDLE_NAME = "Memories";
export const CAPABILITIES = ["ASSOCIATED_DOMAINS"];
export const INTERNAL_GROUP = "Patrick";
const API = "https://api.appstoreconnect.apple.com";

const base64url = (value) => Buffer.from(value).toString("base64url");

/** An ES256 token for the App Store Connect API, valid for 15 minutes. */
export function buildToken({ keyId, issuerId, privateKeyPem, nowSeconds }) {
	const header = base64url(
		JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }),
	);
	const payload = base64url(
		JSON.stringify({
			iss: issuerId,
			iat: nowSeconds,
			exp: nowSeconds + 15 * 60,
			aud: "appstoreconnect-v1",
		}),
	);
	const signature = sign("sha256", Buffer.from(`${header}.${payload}`), {
		key: createPrivateKey(privateKeyPem),
		dsaEncoding: "ieee-p1363",
	});
	return `${header}.${payload}.${signature.toString("base64url")}`;
}

/** What has to happen, given the bundle id found (or null) and its capability types. */
export function planBundle(bundle, capabilityTypes) {
	const actions = [];
	if (!bundle) actions.push({ kind: "create-bundle" });
	for (const type of CAPABILITIES) {
		if (!bundle || !capabilityTypes.includes(type)) {
			actions.push({ kind: "enable-capability", type });
		}
	}
	return actions;
}

/**
 * The tester to add, from TESTFLIGHT_TESTER as "email,First,Last". Null when unset or malformed.
 */
export function parseTester(value) {
	const [email, firstName, lastName] = String(value ?? "")
		.split(",")
		.map((part) => part.trim());
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email ?? "") || !firstName) {
		return null;
	}
	return { email, firstName, lastName: lastName || "" };
}

/** An address shortened for a log line: first letter of each part, the rest hidden. */
export function maskEmail(email) {
	const [local = "", domain = ""] = String(email).split("@");
	const dot = domain.lastIndexOf(".");
	const host = dot > 0 ? domain.slice(0, dot) : domain;
	const tld = dot > 0 ? domain.slice(dot) : "";
	return `${local.slice(0, 1)}***@${host.slice(0, 1)}***${tld}`;
}

async function api(token, method, route, body, fetchImpl = fetch) {
	const response = await fetchImpl(`${API}${route}`, {
		method,
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
		},
		body: body ? JSON.stringify(body) : undefined,
		signal: AbortSignal.timeout(30_000),
	});
	const text = await response.text();
	if (!response.ok) {
		let detail = text.slice(0, 300);
		try {
			const parsed = JSON.parse(text);
			detail = (parsed.errors ?? [])
				.map((e) => `${e.code}: ${e.detail ?? e.title}`)
				.join("; ");
		} catch {}
		const error = new Error(
			`${method} ${route.split("?")[0]} answered ${response.status}: ${detail}`,
		);
		error.status = response.status;
		throw error;
	}
	return text ? JSON.parse(text) : {};
}

async function ask(question) {
	const rl = createInterface({ input: process.stdin, output: process.stdout });
	try {
		return (await rl.question(question)).trim();
	} finally {
		rl.close();
	}
}

/** The App Store Connect token from the environment, or null when a variable is missing. */
function tokenFromEnv() {
	const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
	if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_P8) return null;
	return buildToken({
		keyId: ASC_KEY_ID,
		issuerId: ASC_ISSUER_ID,
		privateKeyPem: ASC_KEY_P8,
		nowSeconds: Math.floor(Date.now() / 1000),
	});
}

/**
 * Registers the bundle id and enables the missing capabilities, after `confirm`, and verifies by
 * reading back. The App Store Connect calls come in as `findBundle` (the bundle or null),
 * `capabilityTypes(bundle)`, `createBundle()` and `enableCapability(bundle, type)`, so the tests run
 * it against a fake. Answers `{ ok }`; every line goes to `log`.
 */
export async function applyBundle({
	findBundle,
	capabilityTypes,
	createBundle,
	enableCapability,
	confirm,
	log,
}) {
	let bundle = await findBundle();
	const actions = planBundle(bundle, bundle ? await capabilityTypes(bundle) : []);
	if (actions.length === 0) {
		log(`DONE. ${BUNDLE_ID} is registered with every capability. Nothing to do.`);
		return { ok: true };
	}
	log("Plan:");
	for (const action of actions) {
		if (action.kind === "create-bundle")
			log(`  register ${BUNDLE_ID} (${BUNDLE_NAME}, iOS)`);
		if (action.kind === "enable-capability")
			log(`  enable capability ${action.type}`);
	}
	if (!(await confirm())) {
		log(
			"Nothing changed. Run in a terminal and answer y, or set IOS_SETUP_YES=1.",
		);
		return { ok: false };
	}
	for (const action of actions) {
		if (action.kind === "create-bundle") {
			bundle = await createBundle();
			log(`Registered ${BUNDLE_ID}.`);
		}
		if (action.kind === "enable-capability") {
			await enableCapability(bundle, action.type);
			log(`Enabled ${action.type}.`);
		}
	}
	const check = await findBundle();
	const types = check ? await capabilityTypes(check) : [];
	const missing = CAPABILITIES.filter((t) => !types.includes(t));
	if (!check || missing.length) {
		log(
			`FAILED: after applying, bundle ${check ? "exists" : "missing"}, capabilities missing: ${missing.join(", ") || "none"}`,
		);
		return { ok: false };
	}
	log(`DONE. ${BUNDLE_ID} is registered with every capability.`);
	return { ok: true };
}

async function bundlePhase() {
	const token = tokenFromEnv();
	if (!token) {
		console.log("REFUSED: set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8.");
		process.exit(1);
	}
	const result = await applyBundle({
		findBundle: async () => {
			const query = `filter[identifier]=${encodeURIComponent(BUNDLE_ID)}&filter[platform]=IOS&limit=200`;
			const found = await api(token, "GET", `/v1/bundleIds?${query}`);
			return (
				(found.data ?? []).find(
					(b) => b.attributes?.identifier === BUNDLE_ID,
				) ?? null
			);
		},
		capabilityTypes: async (bundle) => {
			const found = await api(
				token,
				"GET",
				`/v1/bundleIds/${bundle.id}/bundleIdCapabilities`,
			);
			return (found.data ?? []).map((c) => c.attributes?.capabilityType);
		},
		createBundle: async () => {
			const created = await api(token, "POST", "/v1/bundleIds", {
				data: {
					type: "bundleIds",
					attributes: {
						identifier: BUNDLE_ID,
						name: BUNDLE_NAME,
						platform: "IOS",
					},
				},
			});
			return created.data;
		},
		enableCapability: (bundle, type) =>
			api(token, "POST", "/v1/bundleIdCapabilities", {
				data: {
					type: "bundleIdCapabilities",
					attributes: { capabilityType: type },
					relationships: {
						bundleId: { data: { type: "bundleIds", id: bundle.id } },
					},
				},
			}),
		confirm: async () => {
			if (process.env.IOS_SETUP_YES === "1") return true;
			if (!process.stdin.isTTY) return false;
			return /^y(es)?$/i.test(await ask("Apply? (y/N) "));
		},
		log: (line) => console.log(line),
	});
	if (!result.ok) process.exit(1);
}

/** Text with every occurrence of the address replaced by its masked form. */
export function maskText(text, email) {
	const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return String(text).replace(new RegExp(escaped, "gi"), maskEmail(email));
}

/**
 * Makes sure the internal group exists with access to every build and holds the tester. The tester
 * very likely exists team-wide already (a person who tests another app), so it is looked up first and
 * only added to the group; it is created only when not found. The App Store Connect calls come in as
 * `findApp`, `findGroup(app)`, `createGroup(app)`, `findTester(email)` (the tester or null),
 * `addToGroup(group, tester)` (answers "added", "already" or "refused") and
 * `createInGroup(group, tester)`. Apple refuses some existing testers with 409 "Tester(s) cannot be
 * assigned"; those go through the create call with the group, as in EndoMonday.
 * Idempotent. The address only ever reaches `log` masked.
 */
export async function syncTesters({
	tester,
	findApp,
	findGroup,
	createGroup,
	findTester,
	addToGroup,
	createInGroup,
	log,
}) {
	const app = await findApp();
	if (!app) throw new Error(`no app record for ${BUNDLE_ID}`);
	let group = await findGroup(app);
	if (!group) {
		group = await createGroup(app);
		log(`Created internal group ${INTERNAL_GROUP}.`);
	}
	const existing = await findTester(tester.email);
	const outcome = existing ? await addToGroup(group, existing) : "refused";
	if (outcome !== "refused") {
		log(
			outcome === "already"
				? `${maskEmail(tester.email)} is already in ${INTERNAL_GROUP}.`
				: `Added the existing tester ${maskEmail(tester.email)} to ${INTERNAL_GROUP}.`,
		);
	} else {
		await createInGroup(group, tester);
		log(`Created tester ${maskEmail(tester.email)} in ${INTERNAL_GROUP}.`);
	}
	log(`DONE. Internal group ${INTERNAL_GROUP} has the tester.`);
}

/**
 * The testers phase against the real API, with `fetchImpl` injectable for tests. Every error that
 * leaves it has the address masked, and the API helper never puts a query string in a message.
 * VERIFY WHEN RUN: the endpoint shapes (GET /v1/betaTesters?filter[email]=, POST
 * /v1/betaGroups/{id}/relationships/betaTesters, POST /v1/betaTesters) are from Apple's API naming
 * and the template's calls, not yet seen answering for this account.
 */
export async function runTesters({ token, tester, fetchImpl = fetch, log }) {
	const call = (method, route, body) => api(token, method, route, body, fetchImpl);
	try {
		await syncTesters({
			tester,
			findApp: async () => {
				const apps = await call(
					"GET",
					`/v1/apps?filter[bundleId]=${encodeURIComponent(BUNDLE_ID)}`,
				);
				return (
					(apps.data ?? []).find((a) => a.attributes?.bundleId === BUNDLE_ID) ??
					null
				);
			},
			findGroup: async (app) => {
				const groups = await call("GET", `/v1/apps/${app.id}/betaGroups?limit=200`);
				return (
					(groups.data ?? []).find(
						(g) => g.attributes?.name === INTERNAL_GROUP,
					) ?? null
				);
			},
			createGroup: async (app) => {
				const created = await call("POST", "/v1/betaGroups", {
					data: {
						type: "betaGroups",
						attributes: {
							name: INTERNAL_GROUP,
							isInternalGroup: true,
							hasAccessToAllBuilds: true,
						},
						relationships: { app: { data: { type: "apps", id: app.id } } },
					},
				});
				return created.data;
			},
			findTester: async (email) => {
				const found = await call(
					"GET",
					`/v1/betaTesters?filter[email]=${encodeURIComponent(email)}&limit=200`,
				);
				return (
					(found.data ?? []).find(
						(t) => t.attributes?.email?.toLowerCase() === email.toLowerCase(),
					) ?? null
				);
			},
			addToGroup: async (group, existing) => {
				try {
					await call("POST", `/v1/betaGroups/${group.id}/relationships/betaTesters`, {
						data: [{ type: "betaTesters", id: existing.id }],
					});
					return "added";
				} catch (error) {
					if (error.status !== 409) throw error;
					// A conflict: already a member counts as success, anything else is a refusal.
					const members = await call(
						"GET",
						`/v1/betaGroups/${group.id}/betaTesters?limit=200`,
					);
					if ((members.data ?? []).some((t) => t.id === existing.id)) {
						return "already";
					}
					return "refused";
				}
			},
			createInGroup: (group, member) =>
				call("POST", "/v1/betaTesters", {
					data: {
						type: "betaTesters",
						attributes: member,
						relationships: {
							betaGroups: { data: [{ type: "betaGroups", id: group.id }] },
						},
					},
				}),
			log,
		});
	} catch (error) {
		throw new Error(maskText(error.message, tester.email));
	}
}

async function testersPhase() {
	const token = tokenFromEnv();
	const tester = parseTester(process.env.TESTFLIGHT_TESTER);
	if (!token || !tester) {
		console.log(
			"REFUSED: set ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 and TESTFLIGHT_TESTER (email,First,Last).",
		);
		process.exit(1);
	}
	await runTesters({ token, tester, log: (line) => console.log(line) });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	const phase = process.env.IOS_SETUP_PHASE ?? "bundle";
	const phases = { bundle: bundlePhase, testers: testersPhase };
	if (!Object.hasOwn(phases, phase)) {
		console.log(
			`REFUSED: unknown IOS_SETUP_PHASE "${phase}" (use bundle or testers).`,
		);
		process.exit(1);
	}
	phases[phase]().catch((error) => {
		console.log(`FAILED: ${error.message}`);
		process.exit(1);
	});
}
