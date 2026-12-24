// The name of an event, the same for everyone it concerns. It is the row's key, the
// id the browser sees and the mark on the push about it, so one thing counts once
// however it is opened. Short and free of ids, as it travels in an address.
import { createHash } from "node:crypto";

const key = (...parts: string[]): string => createHash("sha256").update(parts.join(":")).digest("hex").slice(0, 32);

export const eventKey = {
  // Created and shared are one event: "you can see this vacation now".
  vacation: (tripId: string) => key("vacation", tripId),
  tagged: (tripId: string) => key("tagged", tripId),
  photos: (tripId: string, uploaderId: string, day: string) => key("photos", tripId, uploaderId, day),
  notes: (tripId: string, authorId: string, day: string) => key("notes", tripId, authorId, day),
  onThisDay: (day: string, tripId: string) => key("on_this_day", day, tripId),
  joined: (familyId: string, personIds: readonly string[]) => key("joined", familyId, ...[...personIds].sort()),
  stamp: (countryKey: string) => key("stamp", countryKey),
  rank: (level: number) => key("rank", String(level)),
};
