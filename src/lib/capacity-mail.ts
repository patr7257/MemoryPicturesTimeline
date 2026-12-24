// The warning mail to the owner: what it says and when it goes out. The database
// and the mail provider come in through CapacityMailDeps, so this is unit tested
// with fakes. The server side is capacity-mail-server.ts.
import { capacityWarnings, type CapacityFacts, type CapacityWarning } from "./capacity";

export type CapacityMailDeps = {
  read(): Promise<CapacityFacts>;
  // True when this warning may be mailed now, and from then on nobody else's.
  claim(warning: CapacityWarning): Promise<boolean>;
  // Gives a claim back after a failed mail, so tomorrow tries again.
  release(warning: CapacityWarning): Promise<void>;
  // False when no mail went out.
  send(subject: string, text: string): Promise<boolean>;
  adminUrl: string;
};

export function capacityMail(warnings: readonly CapacityWarning[], adminUrl: string): { subject: string; text: string } {
  return {
    subject: warnings.length === 1 ? warnings[0].title : `${warnings.length} things are filling up`,
    text: `${warnings.map((w) => `${w.title}\n${w.detail}`).join("\n\n")}\n\nAll the numbers: ${adminUrl}\n`,
  };
}

// One mail with every warning that is due. Returns how many it held.
export async function sendCapacityWarnings(deps: CapacityMailDeps): Promise<number> {
  const due: CapacityWarning[] = [];
  for (const w of capacityWarnings(await deps.read())) if (await deps.claim(w)) due.push(w);
  if (due.length === 0) return 0;
  const { subject, text } = capacityMail(due, deps.adminUrl);
  if (await deps.send(subject, text).catch(() => false)) return due.length;
  for (const w of due) await deps.release(w);
  return 0;
}
