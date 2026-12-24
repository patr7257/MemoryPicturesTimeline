import { PersonDot } from "@/components/family/PersonDot";
import type { PersonChoice } from "@/lib/family-queries";
import { resolvePersonColors } from "@/lib/person-colors";

// The people of a family, read-only. Only those in `people`, whom the viewer may see.
export function FamilyPeople({ memberIds, people }: { memberIds: readonly string[]; people: PersonChoice[] }) {
  const colors = resolvePersonColors(people.filter((p) => memberIds.includes(p.id)));
  const byId = new Map(people.map((p) => [p.id, p]));
  return (
    <ul aria-label="People" className="flex flex-wrap gap-x-5 gap-y-2">
      {memberIds.map((id) => {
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
  );
}
