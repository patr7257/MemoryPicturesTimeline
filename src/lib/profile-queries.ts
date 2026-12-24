// Server-only reads for the viewer's own avatar and profile form.
import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { people, personInitials } from "@/db/schema";
import type { Viewer } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { getVisiblePeople } from "@/lib/family-queries";
import { isMissingTable } from "@/lib/passport/events";
import { resolvePersonColors, type Hex } from "@/lib/person-colors";
import { colorChoices, defaultInitials, type ColorChoice } from "@/lib/profile";

// The initials a person chose. Null without any, and while the table does not
// exist (its migration is run by hand, maybe after the deploy).
export async function getChosenInitials(personId: string): Promise<string | null> {
  try {
    const [row] = await getDb()
      .select({ initials: personInitials.initials })
      .from(personInitials)
      .where(eq(personInitials.personId, personId));
    return row?.initials ?? null;
  } catch (err) {
    if (isMissingTable(err)) return null;
    throw err;
  }
}

// The colour the maps give this person for this viewer.
async function ownColor(viewer: Viewer, personId: string): Promise<Hex | undefined> {
  const scope = await getFamilyScope(viewer);
  const inScope = scope.people.some((p) => p.id === personId);
  return resolvePersonColors(inScope ? scope.people : await getVisiblePeople(viewer))[personId];
}

// The circle in the header. Empty for a login without a person, which keeps the
// plain first letter.
export async function getOwnAvatar(viewer: Viewer): Promise<{ initials?: string; color?: string }> {
  if (viewer.personId === null) return {};
  const [initials, color] = await Promise.all([getChosenInitials(viewer.personId), ownColor(viewer, viewer.personId)]);
  return { initials: initials ?? defaultInitials(viewer.name, viewer.email), color };
}

export type OwnProfile = { initials: string | null; colorKey: string | null; hex: string | undefined; colors: ColorChoice[] };

export async function getOwnProfile(viewer: Viewer): Promise<OwnProfile | null> {
  const { personId } = viewer;
  if (personId === null) return null;
  // Colours are unique across all families, so every owner counts. Only the
  // names the viewer may see leave colorChoices.
  const [initials, hex, owners, visible] = await Promise.all([
    getChosenInitials(personId),
    ownColor(viewer, personId),
    getDb().select({ id: people.id, color: people.color }).from(people),
    getVisiblePeople(viewer),
  ]);
  return {
    initials,
    colorKey: owners.find((o) => o.id === personId)?.color ?? null,
    hex,
    colors: colorChoices(owners, personId, visible),
  };
}
