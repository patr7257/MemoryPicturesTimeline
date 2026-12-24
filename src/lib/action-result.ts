// What a server action returns. Actions never throw a message: production
// masks thrown messages, so the error travels as data.
import type { FeatureId } from "./features";

// Which limit of a family's plan was in the way. "plan": none, someone only asks
// what a larger plan holds.
export type FamilyLimit = { kind: "people" | "vacations" | "photos" | "storage" | "plan"; familyId: string };
// What makes the upgrade popup open instead of an error (components/upgrade).
export type UpgradeReason = { limit?: FamilyLimit; feature?: FeatureId };

export type Refusal = { ok: false; error: string } & UpgradeReason;
export type ActionResult<T = object> = ({ ok: true } & T) | Refusal;

export const fail = (error: string, reason?: UpgradeReason): Refusal => ({ ok: false, error, ...reason });
