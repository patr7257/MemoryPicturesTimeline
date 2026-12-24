import { describe, expect, it } from "vitest";

import {
  GB,
  MAX_FAMILY_PEOPLE,
  PERSON_PLANS,
  PLANS,
  PLANS_FOR_SALE,
  R2_RATES,
  USD_TO_DKK,
  formatBytes,
  isPlanId,
  planOf,
} from "./plans";

describe("PLANS", () => {
  it("free is 2 people and 5 vacations with 5 photos each, and never above 2 GB", () => {
    expect(PLANS.free.maxPeople).toBe(2);
    expect(PLANS.free.maxVacations).toBe(5);
    expect(PLANS.free.maxPhotosPerVacation).toBe(5);
    expect(PLANS.free.storageBytes).toBe(2 * GB);
  });

  it("plus is 5 people, 50 vacations, 20 GB and 29 a month", () => {
    expect(PLANS.plus.maxPeople).toBe(5);
    expect(PLANS.plus.maxVacations).toBe(50);
    expect(PLANS.plus.storageBytes).toBe(20 * GB);
    expect(PLANS.plus.monthlyDkk).toBe(29);
  });

  it("max is 10 people, 250 vacations, 80 GB and 59 a month", () => {
    expect(PLANS.max.maxPeople).toBe(10);
    expect(PLANS.max.maxVacations).toBe(250);
    expect(PLANS.max.storageBytes).toBe(80 * GB);
    expect(PLANS.max.monthlyDkk).toBe(59);
  });

  it("counts photos per vacation on the free plan only", () => {
    for (const p of [PLANS.plus, PLANS.max, PLANS.founder]) {
      expect(p.maxPhotosPerVacation).toBeNull();
    }
  });

  // Prices include 25% moms; the card fee is 1.5% + 1.80 kr and billing 0.7%.
  it("covers its own storage when completely full, after moms and the card fee", () => {
    for (const p of [PLANS.plus, PLANS.max]) {
      const price = p.monthlyDkk ?? 0;
      const income = price / 1.25 - (price * 0.022 + 1.8);
      const storage = ((p.storageBytes ?? 0) / GB) * Math.max(...R2_RATES.map((r) => r.usdPerGbMonth)) * USD_TO_DKK;
      expect(income).toBeGreaterThan(storage);
    }
  });

  it("founder has every limit of max, no price, and is not for sale", () => {
    for (const limit of ["storageBytes", "maxPeople", "maxVacations", "maxPhotosPerVacation"] as const) {
      expect(PLANS.founder[limit], limit).toBe(PLANS.max[limit]);
    }
    expect(PLANS.founder.monthlyDkk).toBeNull();
    expect(PLANS.founder.forSale).toBe(false);
  });

  it("sells a year for the price of ten months", () => {
    for (const p of [PLANS.plus, PLANS.max, ...PERSON_PLANS.filter((x) => x.monthlyDkk > 0)]) {
      expect(p.yearlyDkk).toBe((p.monthlyDkk ?? 0) * 10);
    }
  });

  it("has three tiers of each kind and recommends the middle one", () => {
    for (const tiers of [PLANS_FOR_SALE, PERSON_PLANS]) {
      expect(tiers.map((p) => p.recommended)).toEqual([false, true, false]);
    }
  });

  it("lists free, plus, max for sale in that order", () => {
    expect(PLANS_FOR_SALE.map((p) => p.id)).toEqual(["free", "plus", "max"]);
  });

  it("caps a family at 8 people", () => {
    expect(MAX_FAMILY_PEOPLE).toBe(8);
  });
});

describe("cost constants", () => {
  it("pins the R2 rates, newest first, and the exchange rate", () => {
    expect(R2_RATES.map((r) => r.usdPerGbMonth)).toEqual([0.0185, 0.015]);
    expect(R2_RATES[0].from > R2_RATES[1].from).toBe(true);
    expect(USD_TO_DKK).toBe(7);
  });
});

describe("planOf and isPlanId", () => {
  it("reads an unknown, null or missing id as free", () => {
    expect(planOf("nonsense").id).toBe("free");
    expect(planOf(null).id).toBe("free");
    expect(planOf(undefined).id).toBe("free");
  });

  it("returns a known plan", () => {
    expect(planOf("max").id).toBe("max");
  });

  it("recognises plan ids", () => {
    expect(isPlanId("plus")).toBe(true);
    expect(isPlanId("gold")).toBe(false);
    expect(isPlanId(3)).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats bytes, KB, MB and GB", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(512 * 1024 * 1024)).toBe("512 MB");
    expect(formatBytes(2040109466)).toBe("1.9 GB");
    expect(formatBytes(GB)).toBe("1 GB");
    expect(formatBytes(2 * GB)).toBe("2 GB");
    expect(formatBytes(50 * GB)).toBe("50 GB");
    expect(formatBytes(Math.round(29.8 * GB))).toBe("29.8 GB");
    expect(formatBytes(Math.round(2.04 * GB))).toBe("2 GB");
    expect(formatBytes(1024 * 1024 - 1)).toBe("1023 KB");
    expect(formatBytes(GB - 1)).toBe("1023 MB");
  });
});
