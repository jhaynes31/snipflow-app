import { describe, expect, test } from "bun:test";
import { buildFilmingQueue, buildHistory, chooseCandidate, dailyFormats, dayNumber, planWeekSlots, seriesOptionsFor, weekStartOf, addDays, type PlanCandidate } from "./weekPlan";
import { DAILY_FORMAT_MIX, PROTECTION_MAX_SHARE, VIDEOS_PER_DAY } from "./brand";
import type { PillarId } from "./scriptFormats";

/** A small deterministic random so the plan is the same every run. */
function seeded(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const PILLARS: PillarId[] = ["paychecks", "saving", "debt", "credit", "banking", "investing", "everyday", "protection"];
function bank(topicsPerPillar = 6, factsPerTopic = 8): PlanCandidate[] {
  const out: PlanCandidate[] = [];
  for (const pillar of PILLARS) for (let t = 0; t < topicsPerPillar; t++) for (let f = 0; f < factsPerTopic; f++) out.push({ topic: `${pillar} topic ${t}`, pillar, fact: `${pillar} ${t} fact ${f} with 42%` });
  return out;
}
const empty = buildHistory([]);
const monday = dayNumber("2026-03-02");

describe("weeks and days", () => {
  test("a week starts on Monday", () => {
    expect(weekStartOf("2026-03-04")).toBe("2026-03-02");
    expect(weekStartOf("2026-03-02")).toBe("2026-03-02");
    expect(weekStartOf("2026-03-08")).toBe("2026-03-02");
    expect(addDays("2026-03-02", 7)).toBe("2026-03-09");
  });
  test("the daily format list follows the brand mix", () => {
    const f = dailyFormats();
    expect(f.length).toBe(VIDEOS_PER_DAY);
    expect(f.filter((x) => x === "talking").length).toBe(DAILY_FORMAT_MIX.talking);
    expect(f.filter((x) => x === "overlay").length).toBe(DAILY_FORMAT_MIX.overlay);
    expect(f.filter((x) => x === "freeflow").length).toBe(DAILY_FORMAT_MIX.freeflow);
  });
});

describe("planning a week", () => {
  const slots = planWeekSlots({ candidates: bank(), history: empty, weekStartDay: monday, carouselsPerDay: 2, random: seeded() });
  test("seven days of ten videos and two carousels", () => {
    expect(slots.filter((s) => s.kind === "video").length).toBe(70);
    expect(slots.filter((s) => s.kind === "carousel").length).toBe(14);
    for (let d = 0; d < 7; d++) {
      const day = slots.filter((s) => s.day === d && s.kind === "video");
      expect(day.filter((s) => s.format === "talking").length).toBe(5);
      expect(day.filter((s) => s.format === "overlay").length).toBe(3);
      expect(day.filter((s) => s.format === "freeflow").length).toBe(2);
    }
  });
  test("one carousel a day is the floor", () => {
    const one = planWeekSlots({ candidates: bank(), history: empty, weekStartDay: monday, carouselsPerDay: 0, random: seeded() });
    expect(one.filter((s) => s.kind === "carousel").length).toBe(7);
  });
  test("no topic twice on the same day and no topic and fact pair twice in the week", () => {
    for (let d = 0; d < 7; d++) {
      const topics = slots.filter((s) => s.day === d).map((s) => s.topic);
      expect(new Set(topics).size).toBe(topics.length);
    }
    const pairs = slots.map((s) => `${s.topic}|${s.fact}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });
  test("insurance stays under its share of the week", () => {
    const protection = slots.filter((s) => s.pillar === "protection").length;
    expect(protection).toBeLessThanOrEqual(Math.floor(slots.length * PROTECTION_MAX_SHARE));
    expect(protection).toBeGreaterThan(0);
  });
  test("the other pillars are spread, not clumped", () => {
    for (const p of PILLARS.filter((p) => p !== "protection")) {
      const n = slots.filter((s) => s.pillar === p).length;
      expect(n).toBeGreaterThanOrEqual(7);
      expect(n).toBeLessThanOrEqual(16);
    }
  });
  test("series are spread and Ask John is never planned automatically", () => {
    expect(slots.some((s) => s.series === "ask_john")).toBe(false);
    expect(slots.filter((s) => s.series === "myth_or_math").length).toBeGreaterThan(10);
    expect(slots.filter((s) => s.series === "first_paycheck").every((s) => s.pillar === "paychecks")).toBe(true);
    expect(seriesOptionsFor("Buying a First Car", "everyday")[0]).toBe("car_college");
    expect(seriesOptionsFor("Paying for College", "everyday")[0]).toBe("car_college");
  });
  test("talking videos default to about two minutes, the rest to one", () => {
    expect(slots.filter((s) => s.format === "talking").every((s) => s.length === "medium")).toBe(true);
    expect(slots.filter((s) => s.format === "overlay" || s.format === "freeflow").every((s) => s.length === "short")).toBe(true);
  });
});

describe("the 90 day memory", () => {
  test("a pair used last month is skipped while fresh pairs remain", () => {
    const candidates = bank(2, 2);
    const used = candidates.filter((_, i) => i % 2 === 0).map((c) => ({ topic: c.topic, fact: c.fact, dayNumber: monday - 30 }));
    const history = buildHistory(used);
    const usedKeys = new Set(used.map((u) => `${u.topic}|${u.fact}`));
    const first = chooseCandidate({ candidates, history, weekStartDay: monday, day: 0, totalSlots: 10, random: seeded(3) }, { slots: [], seriesCount: new Map() });
    expect(first).not.toBeNull();
    expect(usedKeys.has(`${first!.topic}|${first!.fact}`)).toBe(false);
  });
  test("when every pair was used, the oldest comes back first", () => {
    const candidates = bank(1, 1);
    const rows = candidates.map((c, i) => ({ topic: c.topic, fact: c.fact, dayNumber: monday - 10 - i * 5 }));
    const history = buildHistory(rows);
    const pick = chooseCandidate({ candidates, history, weekStartDay: monday, day: 0, totalSlots: 10, random: () => 0 }, { slots: [], seriesCount: new Map() });
    expect(pick?.topic).toBe(candidates[candidates.length - 1].topic);
  });
  test("a swap never returns the topic being swapped out", () => {
    const candidates = bank(1, 3);
    const pick = chooseCandidate({ candidates, history: empty, weekStartDay: monday, day: 0, totalSlots: 10, random: seeded(), excludeTopics: ["paychecks topic 0"] }, { slots: [], seriesCount: new Map() });
    expect(pick?.topic).not.toBe("paychecks topic 0");
  });
});

describe("the filming queue", () => {
  test("groups by format in filming order and changes shirts every three videos", () => {
    const slots = planWeekSlots({ candidates: bank(), history: empty, weekStartDay: monday, carouselsPerDay: 1, random: seeded() }).filter((s) => s.day === 2);
    const q = buildFilmingQueue(slots);
    expect(q.map((g) => g.format)).toEqual(["talking", "overlay", "freeflow"]);
    expect(q[0].batches.map((b) => b.items.length)).toEqual([3, 2]);
    expect(q[0].batches.map((b) => b.shirt)).toEqual([1, 2]);
    expect(q[1].batches[0].shirt).toBe(3);
    expect(q[2].batches[0].shirt).toBe(4);
    expect(q.flatMap((g) => g.batches).flatMap((b) => b.items).length).toBe(10);
  });
});
