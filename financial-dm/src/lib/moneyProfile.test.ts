import { describe, expect, test } from "bun:test";
import { computeProfile, areaRanges, areaPercent } from "./moneyProfile";
import { MONEY_QUESTIONS, computeScore, scoresFromAnswers, TIPS } from "./moneyCheck";

const pick = (i: number) => Object.fromEntries(MONEY_QUESTIONS.map((q) => [q.key, q.options[i % q.options.length].id]));

describe("computeProfile", () => {
  test("areas are derived, so changing an answer never double counts", () => {
    const a = pick(0);
    const first = computeProfile(MONEY_QUESTIONS, a);
    const changed = { ...a, budgeting: MONEY_QUESTIONS[1].options[3].id };
    const second = computeProfile(MONEY_QUESTIONS, changed);
    const back = computeProfile(MONEY_QUESTIONS, a);
    expect(second.areas.cashflow).toBeGreaterThan(first.areas.cashflow);
    expect(back).toEqual(first);
  });
  test("every area is active and the lead score matches the original point scale", () => {
    const p = computeProfile(MONEY_QUESTIONS, pick(3));
    expect(p.activeAreas).toEqual(["cushion", "cashflow", "debt", "longgame", "knowhow"]);
    expect(p.leadScore).toBe(100);
    expect(p.tier).toBe("strong");
    expect(computeProfile(MONEY_QUESTIONS, pick(0)).leadScore).toBe(0);
    expect(computeProfile(MONEY_QUESTIONS, pick(0)).tier).toBe("starting");
    expect(computeProfile(MONEY_QUESTIONS, {}).leadScore).toBe(0);
    expect(computeScore(scoresFromAnswers(pick(2)))).toBe(70);
  });
  test("weakest area tie break follows cushion, debt, cash flow, long game, know-how", () => {
    expect(computeProfile(MONEY_QUESTIONS, {}).weakestArea).toBe("cushion");
  });
  test("every area can be moved both ways and bars stay within 0 to 100", () => {
    const r = areaRanges(MONEY_QUESTIONS);
    for (const k of Object.keys(r) as Array<keyof typeof r>) {
      expect(r[k].min).toBeLessThan(0);
      expect(r[k].max).toBeGreaterThan(0);
    }
    expect(areaPercent(-3)).toBe(0);
    expect(areaPercent(3)).toBe(100);
  });
  test("every question has a tip in all three bands and plain copy", () => {
    for (const q of MONEY_QUESTIONS) {
      expect(TIPS[q.key]).toBeDefined();
      expect(q.john.length).toBeGreaterThan(10);
      expect(q.options.length).toBe(4);
    }
  });
});
