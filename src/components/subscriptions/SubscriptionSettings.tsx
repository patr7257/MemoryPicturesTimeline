// What /settings/subscription shows: the person's own subscription and, clearly
// apart from it, the family's. The page looks the facts up.
import Link from "next/link";

import { FamilyStorage } from "@/components/family/FamilyStorage";
import { SettingsCard, SettingsPage, SettingsRow } from "@/components/settings/parts";
import type { StorageInfo } from "@/lib/family-storage";
import type { PersonAccess } from "@/lib/person-access";
import { planOf, PLANS, type PersonPlanId } from "@/lib/plans";
import { PAGE_TEXT } from "@/lib/pricing-copy";

import { BILLING_TEXT, PAID_TEXT, familyCards, personCards } from "./plan-cards";
import { PlanPicker } from "./PlanPicker";
import { WebOnly } from "./WebOnly";

export type FamilySubscription = {
  name: string;
  plan: string | null;
  // "3 of 10 vacations" for a plan that counts them; the storage otherwise.
  counts: string | undefined;
  storage: StorageInfo | undefined;
  isAdmin: boolean;
  // The admins this viewer may see, by name.
  admins: string[];
};

// Personal subscriptions are not stored yet, so nobody has a paid one.
const PERSON_PLAN_NOW: PersonPlanId = "basic";

const PICKER_TEXT = { ...BILLING_TEXT, ...PAID_TEXT, recommended: PAGE_TEXT.recommended, free: "Nothing to pay" };

export function SubscriptionSettings({
  showPlans,
  access,
  family,
  severalFamilies,
}: {
  // False in the iPhone app: then no price, no plan to buy and no link to them.
  showPlans: boolean;
  access: PersonAccess;
  // The active family; null for someone in none.
  family: FamilySubscription | null;
  severalFamilies: boolean;
}) {
  const plan = planOf(family?.plan);
  const founder = access.reason === "founder-family";
  return (
    <SettingsPage title="Subscription" intro="There are two kinds: one is yours alone, the other belongs to the whole family.">
      <section aria-labelledby="own-plan">
        <h3 id="own-plan" className="text-2xl font-bold">
          Your subscription
        </h3>
        <p className="mt-1 mb-3 text-pretty text-muted-foreground">Extras for you. They follow you into every family you are in.</p>
        <SettingsCard>
          {founder ? (
            <SettingsRow label="Full access, because you are in a founder family">
              Countries, reminders and all slideshows are yours for as long as you are in it.
              {showPlans && <WebOnly> You pay nothing.</WebOnly>}
            </SettingsRow>
          ) : (
            <SettingsRow label="Everything is open">
              Countries, reminders and all slideshows are available to you.
              {showPlans && <WebOnly> You pay nothing, and the paid plans cannot be bought yet.</WebOnly>}
            </SettingsRow>
          )}
        </SettingsCard>
        {showPlans && (
          <WebOnly>
            <PlanPicker
              label="Plans for you"
              cards={personCards()}
              currentId={founder ? access.planId : PERSON_PLAN_NOW}
              text={{ ...PICKER_TEXT, current: "Your plan" }}
            />
          </WebOnly>
        )}
      </section>

      <section aria-labelledby="family-plan" className="border-t-2 border-border pt-8">
        <h3 id="family-plan" className="text-2xl font-bold">
          Family subscription
        </h3>
        <p className="mt-1 mb-3 text-pretty text-muted-foreground">
          Room for the family&apos;s photos, shared by everyone in it.{" "}
          {showPlans && <WebOnly>Paid for once, for the whole family. </WebOnly>}
          Managed by the family&apos;s admins.
        </p>
        {family === null ? (
          <p>You are not in a family yet.</p>
        ) : (
          <>
            <SettingsCard>
              <SettingsRow label={family.name}>
                <p className="mb-1 text-foreground">{plan.name}</p>
                {family.counts ? <p className="text-sm tabular-nums">{family.counts}</p> : <FamilyStorage info={family.storage} />}
              </SettingsRow>
              <SettingsRow label="Managed by">{managedBy(family)}</SettingsRow>
            </SettingsCard>
            {showPlans && family.isAdmin && (
              <WebOnly>
                {plan.id === "founder" && (
                  <p className="mt-6 text-pretty">{plan.name} has as much room as {PLANS.max.name}, so none of these would give your family more.</p>
                )}
                <PlanPicker
                  label="Plans for the family"
                  cards={familyCards()}
                  currentId={plan.id}
                  text={{ ...PICKER_TEXT, current: "Family's plan" }}
                />
              </WebOnly>
            )}
            {severalFamilies && (
              <Link href="/settings/my-family" className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                See another of your families
              </Link>
            )}
          </>
        )}
      </section>

      {showPlans && (
        <WebOnly>
          <Link href="/subscriptions" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            Questions and answers about subscriptions
          </Link>
        </WebOnly>
      )}
    </SettingsPage>
  );
}

function managedBy({ isAdmin, admins }: FamilySubscription): string {
  if (isAdmin) return "You are an admin of this family.";
  if (admins.length === 0) return "The people who run Vacation Timeline.";
  const last = admins[admins.length - 1];
  const names = admins.length === 1 ? last : `${admins.slice(0, -1).join(", ")} and ${last}`;
  return `${names}. Ask them if the family needs something changed.`;
}
