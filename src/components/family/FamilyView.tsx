import { OwnFamilyAdmin } from "@/components/family/OwnFamilyAdmin";
import type { OwnFamily } from "@/lib/own-family-queries";
import { FamilyStorage } from "@/components/family/FamilyStorage";
import type { StorageInfo } from "@/lib/family-storage";
import { PersonDot } from "@/components/family/PersonDot";
import type { FamilyWithMembers, PersonChoice } from "@/lib/family-queries";
import { resolvePersonColors } from "@/lib/person-colors";

// A family's page for everyone who does not manage it as a super admin: the
// people in it, read-only, except a family that runs itself for its admins
// (OwnFamilyAdmin).
export function FamilyView({
  families,
  people,
  storage,
  own,
  counts,
}: {
  families: FamilyWithMembers[];
  people: PersonChoice[];
  storage: Record<string, StorageInfo>;
  // The families this viewer runs.
  own: OwnFamily[];
  // "3 of 10 vacations" for a family whose plan counts them instead of storage.
  counts: Record<string, string>;
}) {
  const mine = new Map(own.map((f) => [f.id, f.people]));
  const colors = resolvePersonColors(people);
  const byId = new Map(people.map((p) => [p.id, p]));

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-8 md:pb-24 sm:px-6">
      <h1 className="font-hand mb-5 text-4xl leading-none sm:text-5xl">My family</h1>
      <div className="flex flex-col gap-6">
        {families.map((f) => (
          <section key={f.id} aria-labelledby={`family-${f.id}`}>
            {mine.has(f.id) ? (
              <OwnFamilyAdmin familyId={f.id} familyName={f.name} people={mine.get(f.id) ?? []} colors={colors} />
            ) : (
              <>
                <h2 id={`family-${f.id}`} className="font-hand mb-2 text-2xl">
                  {f.name}
                </h2>
                <ul className="flex flex-wrap gap-x-5 gap-y-2">
                  {f.memberIds.map((id) => {
                    const p = byId.get(id);
                    if (!p) return null;
                    return (
                      <li key={id} className="flex items-center gap-2 text-base">
                        <PersonDot hex={colors[id]} />
                        {p.name}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <div className="mt-2">
              {counts[f.id] ? <p className="text-sm tabular-nums">{counts[f.id]}</p> : <FamilyStorage info={storage[f.id]} />}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
