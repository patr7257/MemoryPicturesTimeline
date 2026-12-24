// What /settings/subscription shows: the person's own subscription and the
// family's, a tab each. Both tabs always name what is active. The page looks the
// facts up; which badge and which card is subscription-tabs.ts.
import Link from "next/link";

import { FamilyStorage } from "@/components/family/FamilyStorage";
import { SettingsCard, SettingsPage, SettingsRow } from "@/components/settings/parts";
import { AddressTabs } from "@/components/ui/address-tabs";
import { TabsContent } from "@/components/ui/tabs";
import type { StorageInfo, VacationCount } from "@/lib/family-storage";
import type { PersonAccess } from "@/lib/person-access";
import { planOf, PLANS } from "@/lib/plans";
import { PAGE_TEXT } from "@/lib/pricing-copy";
import { activeFamilyPlan, activePersonPlan, recommendAbove, SUBSCRIPTION_TABS, type SubscriptionTab } from "@/lib/subscription-tabs";

import { BILLING_TEXT, PAID_TEXT, familyCards, personCards } from "./plan-cards";
import { OldPlanLinks } from "./OldPlanLinks";
import { PlanPicker } from "./PlanPicker";
import { WebOnly } from "./WebOnly";

export type FamilySubscription = {
  name: string;
  plan: string | null;
  // For a plan that counts vacations; the storage is shown otherwise.
  counts: VacationCount | undefined;
  storage: StorageInfo | undefined;
  isAdmin: boolean;
  // The admins this viewer may see, by name.
  admins: string[];
};

const PICKER_TEXT = { ...BILLING_TEXT, ...PAID_TEXT, recommended: PAGE_TEXT.recommended, free: "Nothing to pay", active: "Active" };

const PANEL = "flex flex-col gap-6 pt-4 text-base";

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
  const person = activePersonPlan(access);
  const home = activeFamilyPlan(family);
  const badges: Record<SubscriptionTab, string> = { personal: person.badge, family: home.badge };
  const founder = planOf(family?.plan).id === "founder";
  return (
    <SettingsPage title="Subscription" intro="There are two kinds: one is yours alone, the other belongs to the whole family.">
      <OldPlanLinks />
      <AddressTabs label="Subscription" tabs={SUBSCRIPTION_TABS.map((t) => ({ ...t, badge: badges[t.id] }))}>
        <TabsContent value="personal" className={PANEL}>
          <SettingsCard>
            <ActivePlan name={person.badge}>
              {access.reason === "founder-family" ? (
                <p>Full access for free, because you are in a founder family. It is yours for as long as you are in it.</p>
              ) : (
                <p>
                  Countries, reminders and all slideshows are available to you.
                  {showPlans && <WebOnly> You have bought nothing and pay nothing: the paid plans cannot be bought yet.</WebOnly>}
                </p>
              )}
              <p className="mt-1">Extras for you follow you into every family you are in.</p>
            </ActivePlan>
          </SettingsCard>
          {showPlans && (
            <WebOnly>
              <PlanPicker
                label="Plans for you"
                cards={recommendAbove(personCards(), person)}
                currentId={person.cardId}
                text={{ ...PICKER_TEXT, current: "Your plan" }}
              />
            </WebOnly>
          )}
        </TabsContent>

        <TabsContent value="family" className={PANEL}>
          {family === null ? (
            <p>You are not in a family yet. A family holds the photos, and everyone in it shares the room.</p>
          ) : (
            <>
              <SettingsCard>
                <ActivePlan name={home.badge} of={family.name}>
                  <p className="mb-3">
                    {founder
                      ? "One of the first families, with the most room there is, for free."
                      : "Room for the family's photos, shared by everyone in it."}
                    {showPlans && !founder && <WebOnly> Paid for once, for the whole family.</WebOnly>}
                  </p>
                  <FamilyStorage info={family.storage} counts={family.counts} />
                </ActivePlan>
                <SettingsRow label="Managed by">{managedBy(family)}</SettingsRow>
              </SettingsCard>
              {showPlans && family.isAdmin && (
                <WebOnly>
                  {founder && (
                    <p className="text-pretty">
                      {home.badge} is not for sale and has as much room as {PLANS.max.name}, so none of these would give your family more.
                    </p>
                  )}
                  <PlanPicker
                    label="Plans for the family"
                    cards={recommendAbove(familyCards(), home)}
                    currentId={home.cardId}
                    text={{ ...PICKER_TEXT, current: "Family's plan" }}
                  />
                </WebOnly>
              )}
              {severalFamilies && (
                <Link href="/settings/my-family" className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4">
                  See another of your families
                </Link>
              )}
            </>
          )}
        </TabsContent>
      </AddressTabs>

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

// What is active now, at the top of each tab.
function ActivePlan({ name, of, children }: { name: string; of?: string; children: React.ReactNode }) {
  return (
    <div className="py-4">
      {of && <p className="break-words text-muted-foreground">{of}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-2xl font-bold">{name}</h3>
        <span className="bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">{PICKER_TEXT.active}</span>
      </div>
      <div className="mt-2 text-pretty text-muted-foreground">{children}</div>
    </div>
  );
}

function managedBy({ isAdmin, admins }: FamilySubscription): string {
  if (isAdmin) return "You are an admin of this family.";
  if (admins.length === 0) return "The people who run Vacation Timeline.";
  const last = admins[admins.length - 1];
  const names = admins.length === 1 ? last : `${admins.slice(0, -1).join(", ")} and ${last}`;
  return `${names}. Ask them if the family needs something changed.`;
}
