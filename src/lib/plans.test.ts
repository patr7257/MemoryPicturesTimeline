import { describe, expect, it } from "vitest";

import {
  GB,
  MAX_FAMILY_PEOPLE,
  PLANS,
  PLANS_FOR_SALE,
  R2_USD_PER_GB_MONTH,
  USD_TO_DKK,
  formatBytes,
  isPlanId,
  planOf,
} from "./plans";

describe("PLANS", () => {
  it("free is 2 GB", () => {
    expect(PLANS.free.storageBytes).toBe(2 * GB);
  });

  it("plus is 50 GB and 19 a month", () => {
    expect(PLANS.plus.storageBytes).toBe(50 * GB);
    expect(PLANS.plus.monthlyDkk).toBe(19);
  });

  it("max is 500 GB and 59 a month", () => {
    expect(PLANS.max.storageBytes).toBe(500 * GB);
    expect(PLANS.max.monthlyDkk).toBe(59);
  });

  it("founder is unlimited and not for sale", () => {
    expect(PLANS.founder.storageBytes).toBeNull();
    expect(PLANS.founder.forSale).toBe(false);
  });

  it("has no yearly prices yet", () => {
    for (const p of Object.values(PLANS)) expect(p.yearlyDkk).toBeNull();
  });

  it("lists free, plus, max for sale in that order", () => {
    expect(PLANS_FOR_SALE.map((p) => p.id)).toEqual(["free", "plus", "max"]);
  });

  it("caps a family at 8 people", () => {
    expect(MAX_FAMILY_PEOPLE).toBe(8);
  });
});

describe("cost constants", () => {
  it("pins the R2 rate and the exchange rate", () => {
    expect(R2_USD_PER_GB_MONTH).toBe(0.015);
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
