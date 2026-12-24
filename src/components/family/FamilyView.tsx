import { FamilyPeople } from "@/components/family/FamilyPeople";
import type { FamilyWithMembers, PersonChoice } from "@/lib/family-queries";

// The family's page in the example, read-only. The app's own is
// /settings/my-family/<id>.
export function FamilyView({ families, people }: { families: FamilyWithMembers[]; people: PersonChoice[] }) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-8 md:pb-24 sm:px-6">
      <h1 className="font-hand mb-5 text-4xl leading-none sm:text-5xl">My family</h1>
      <div className="flex flex-col gap-6">
        {families.map((f) => (
          <section key={f.id} aria-labelledby={`family-${f.id}`}>
            <h2 id={`family-${f.id}`} className="font-hand mb-2 text-2xl">
              {f.name}
            </h2>
            <FamilyPeople memberIds={f.memberIds} people={people} />
          </section>
        ))}
      </div>
    </main>
  );
}
