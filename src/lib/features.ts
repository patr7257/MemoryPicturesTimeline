// Every feature that needs a personal plan, and who may use it. The one list: the
// locks, the upgrade popup and the checks on the server all read it. Pure. Reads
// plans.ts (prices), so client components import only its types.
//
// Marking, stats, the image to share and what the vacations fill in belong to the
// Countries page as a whole. Whatever is not here is free for everyone.
import type { PersonAccess } from "./person-access";
import { PERSON_PLANS, type PersonPlanId } from "./plans";

export type Feature = {
  // The smallest plan that holds it.
  plan: PersonPlanId;
  name: string;
  // Its line on the plan's card (PERSON_PLAN_COPY).
  line: string;
};

export const FEATURES = {
  countries: { plan: "explorer", name: "Countries", line: "Countries page, filled in from your vacations" },
  country_details: { plan: "explorer", name: "Years and notes", line: "The year and a private note for each country" },
  wishlist: { plan: "explorer", name: "The wishlist", line: "A wishlist without a limit" },
  on_this_day: { plan: "explorer", name: "On this day", line: "On this day reminders" },
  countries_globe: { plan: "globetrotter", name: "The globe view", line: "Your countries on a 3D globe" },
  countries_together: { plan: "globetrotter", name: "Several people on one map", line: "Several people on one map, a colour each" },
  slideshow_own_way: {
    plan: "globetrotter",
    name: "Slideshows your way",
    line: "Slideshows your way: by time, with dates and notes, at your own pace",
  },
  projector: { plan: "globetrotter", name: "The slide projector", line: "The 3D projector slideshow" },
} as const satisfies Record<string, Feature>;

export type FeatureId = keyof typeof FEATURES;
export const FEATURE_IDS = Object.keys(FEATURES) as FeatureId[];

const rank = (id: PersonPlanId) => PERSON_PLANS.findIndex((p) => p.id === id);
export const personPlanName = (id: PersonPlanId): string => PERSON_PLANS[rank(id)].name;

// May someone with this access use the feature? The access comes from
// effectivePersonAccess, which knows about founder families and the switch.
export function mayUseFeature(access: Pick<PersonAccess, "planId">, feature: FeatureId): boolean {
  return rank(access.planId) >= rank(FEATURES[feature].plan);
}

// The text of a refusal. Shows in the iPhone app too: no price, no way to buy.
export const featureRefusal = (feature: FeatureId): string =>
  `${FEATURES[feature].name}: part of ${personPlanName(FEATURES[feature].plan)}.`;
