import { describe, expect, test } from "bun:test";
import { computeCoverage, approxDollars, isSolo, dependentsSummary, roundTo10k, type LifeAnswers, type DependentId } from "./coverageEngine";
import { COVERAGE_CONFIG } from "./coverageConfig";

const deps = (members: DependentId[], kids = 1, youngest?: LifeAnswers["dependents"]["youngest"]) => ({ members, kids, youngest });

describe("computeCoverage: hand-worked examples", () => {
  test("partner + 2 kids (youngest 5 to 12), paycheck earner", () => {
    const r = computeCoverage({ dependents: deps(["partner", "kids"], 2, "5_12"), income: "75_100", mortgage: "200_300", debts: "10_25", education: "some", employer: "2x", personal: "100_250" });
    expect(r.parts).toEqual({ D: 15_000 + 17_500, I: 87_500 * 10, M: 250_000, E: 25_000 * 2 });
    expect(r.need).toBe(1_207_500);
    expect(r.have).toBe(175_000 + 175_000);
    expect(r.gap).toBe(857_500);
    expect(r.tier).toBe("some"); // 0.29
    expect(r.mostlyWork).toBe(false); // exactly half is not more than half
    expect(r.guide).toBe("beneficiary-check");
    expect(r.assumptions).toEqual([]);
  });
  test("stay-at-home parent (no paycheck) with partner and one child under 5", () => {
    const r = computeCoverage({ dependents: deps(["partner", "kids"], 1, "under5"), income: "none", mortgage: "lt100", debts: "none", education: "none", employer: "50_100", personal: "none" });
    expect(r.earnsPaycheck).toBe(false);
    expect(r.parts).toEqual({ D: 15_000, I: 40_000 * 15, M: 50_000, E: 0 });
    expect(r.need).toBe(665_000);
    expect(r.have).toBe(75_000);
    expect(r.tier).toBe("none"); // 0.11
    expect(r.mostlyWork).toBe(true);
    expect(r.guide).toBe("work-coverage-questions");
  });
  test("solo with pets: only final expenses, and coverage beats the need", () => {
    const r = computeCoverage({ dependents: deps(["pets"]), income: "150p", mortgage: "400p", debts: "100p", employer: "3x", personal: "1mp" });
    expect(r.solo).toBe(true);
    expect(r.parts).toEqual({ D: 15_000, I: 0, M: 0, E: 0 });
    expect(r.need).toBe(15_000);
    expect(r.have).toBe(525_000 + 1_250_000);
    expect(r.gap).toBe(0);
    expect(r.tier).toBe("solo");
    expect(r.guide).toBe("beneficiary-check");
  });
  test("explicit solo choice with nothing else answered", () => {
    const r = computeCoverage({ dependents: deps(["solo"]) });
    expect(r.need).toBe(15_000);
    expect(r.have).toBe(0);
    expect(r.tier).toBe("solo");
    expect(r.guide).toBe("if-something-happens");
  });
  test("co-signer only: debts and mortgage count, income does not; fully covered with no gap; mostly work", () => {
    const r = computeCoverage({ dependents: deps(["cosigner"]), income: "150p", mortgage: "300_400", debts: "50_100", employer: "3x", personal: "none" });
    expect(r.hasDependents).toBe(false);
    expect(r.sharesObligations).toBe(true);
    expect(r.parts).toEqual({ D: 15_000 + 75_000, I: 0, M: 350_000, E: 0 });
    expect(r.need).toBe(440_000);
    expect(r.have).toBe(525_000);
    expect(r.gap).toBe(0);
    expect(r.tier).toBe("full");
    expect(r.mostlyWork).toBe(true);
  });
  test("both coverage answers unsure (paycheck earner) adds two notes", () => {
    const r = computeCoverage({ dependents: deps(["parent"]), income: "50_75", mortgage: "none", debts: "lt10", employer: "unsure", personal: "unsure" });
    expect(r.employerHave).toBe(62_500);
    expect(r.personalHave).toBe(0);
    expect(r.assumptions.length).toBe(2);
  });
  test("no paycheck and unsure about job coverage counts as $0", () => {
    const r = computeCoverage({ dependents: deps(["partner"]), income: "none", employer: "unsure", personal: "none" });
    expect(r.have).toBe(0);
    expect(r.tier).toBe("none");
  });
  test("6+ kids counts as 6 for education; youngest 13 to 17 means 5 years of income", () => {
    const r = computeCoverage({ dependents: deps(["kids"], 9, "13_17"), income: "30_50", education: "most", employer: "none", personal: "none" });
    expect(r.kids).toBe(6);
    expect(r.parts.E).toBe(600_000);
    expect(r.parts.I).toBe(40_000 * 5);
  });
  test("business partner and pets only is not solo", () => {
    const r = computeCoverage({ dependents: deps(["business", "pets"]), income: "50_75", employer: "none", personal: "none" });
    expect(r.solo).toBe(false);
    expect(r.need).toBe(15_000);
    expect(r.tier).toBe("none");
    expect(r.guide).toBe("if-something-happens");
  });
  test("tier boundaries follow the thresholds exactly", () => {
    const t = COVERAGE_CONFIG.tierThresholds;
    const base: LifeAnswers = { dependents: deps(["partner"]), income: "75_100", mortgage: "none", debts: "none", employer: "none", personal: "none" };
    const need = computeCoverage(base).need; // 15,000 + 87,500 * 5 = 452,500
    const at = (ratio: number) => computeCoverage(base, { ...COVERAGE_CONFIG, personalMidpoints: { ...COVERAGE_CONFIG.personalMidpoints, lt100: ratio * need } });
    expect(at(t.some - 0.001).tier).toBe("none");
    expect({ ...at(t.some), ...{} }.tier).toBe("none"); // personal is "none" here; set it below
    const with100 = (ratio: number) => computeCoverage({ ...base, personal: "lt100" }, { ...COVERAGE_CONFIG, personalMidpoints: { ...COVERAGE_CONFIG.personalMidpoints, lt100: ratio * need } });
    expect(with100(t.some).tier).toBe("some");
    expect(with100(t.most - 0.001).tier).toBe("some");
    expect(with100(t.most).tier).toBe("most");
    expect(with100(t.full - 0.001).tier).toBe("most");
    expect(with100(t.full).tier).toBe("full");
  });
});

describe("computeCoverage: rules", () => {
  test("identical answers always give identical output", () => {
    const a: LifeAnswers = { dependents: deps(["partner", "kids"], 3, "under5"), income: "100_150", mortgage: "300_400", debts: "25_50", education: "most", employer: "1x", personal: "250_500" };
    const first = JSON.stringify(computeCoverage(a));
    for (let i = 0; i < 50; i++) expect(JSON.stringify(computeCoverage(a))).toBe(first);
  });
  test("the config is confirmed", () => {
    expect(COVERAGE_CONFIG.confirmedByJohn).toBe(true);
  });
});

describe("helpers", () => {
  test("rounding and display", () => {
    expect(roundTo10k(857_500)).toBe(860_000);
    expect(approxDollars(1_207_500)).toBe("about $1,210,000");
    expect(approxDollars(4_000, 10_000)).toBe("about $10,000");
  });
  test("solo detection and summary", () => {
    expect(isSolo(deps(["pets"]))).toBe(true);
    expect(isSolo(deps(["solo", "pets"]))).toBe(true);
    expect(isSolo(deps(["partner"]))).toBe(false);
    expect(dependentsSummary(deps(["kids", "partner", "parent"], 2))).toBe("Partner, 2 kids, parent");
    expect(dependentsSummary(deps(["pets"]))).toBe("Nobody (pets only)");
    expect(dependentsSummary(deps(["cosigner", "business", "kids"], 6))).toBe("6+ kids, co-signer, business partner");
  });
});
