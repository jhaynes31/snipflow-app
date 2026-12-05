import { describe, expect, test } from "bun:test";
import { GUIDE_PAGES, MONEY_GUIDE_FOR_AREA, guideById, guideForArea, guideForLife } from "./guides";

const FORBIDDEN = /\b(dice|roll|loot|quest|tavern|guild|dungeon|dm|foster|recruit\w*|armor|adventurer|parchment|d20|cursed|party)\b/i;

describe("the free guides", () => {
  test("every guide has unique ids, an intro, and no old theme words", () => {
    const ids = GUIDE_PAGES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of GUIDE_PAGES) {
      const text = JSON.stringify(g);
      expect(text).not.toMatch(FORBIDDEN);
      expect(g.intro.length).toBeGreaterThan(20);
      expect(g.body.length).toBeGreaterThan(1);
    }
  });
  test("every area and every life result has a guide, and old ids still resolve", () => {
    for (const id of Object.values(MONEY_GUIDE_FOR_AREA)) expect(guideById(id)).not.toBeNull();
    expect(guideForArea("debt").id).toBe("debt-payoff-plan");
    expect(guideForLife("if-something-happens").quiz).toBe("life");
    expect(guideById("cursed_armor_decoder")?.id).toBe("work-coverage-questions");
    expect(guideById("str_debt_plan")?.title).toBe("Debt Payoff Plan");
    expect(guideById("nope")).toBeNull();
  });
});
