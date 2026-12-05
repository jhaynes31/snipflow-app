/**
 * Pure scoring for the Money Check-Up. Everything a person is told about
 * their money (the five areas, the tier, the weakest area, the lead score)
 * is computed here from their answers and nothing else.
 */

export type AreaKey = "cushion" | "cashflow" | "debt" | "longgame" | "knowhow";

export const AREA_ORDER: AreaKey[] = ["cushion", "cashflow", "debt", "longgame", "knowhow"];

/** Tie break order for the weakest area. */
export const WEAKEST_PRIORITY: AreaKey[] = ["cushion", "debt", "cashflow", "longgame", "knowhow"];

export const AREA_META: Record<AreaKey, { name: string; meaning: string; icon: string }> = {
  cushion: { name: "Cushion", meaning: "Emergency savings and insurance: how many surprises you can absorb", icon: "🛡️" },
  cashflow: { name: "Cash flow", meaning: "Budgeting and direction: where the money goes each month", icon: "💵" },
  debt: { name: "Debt load", meaning: "How much of each paycheck is already spoken for", icon: "⚖️" },
  longgame: { name: "Long game", meaning: "Retirement, investing, and the paperwork behind them", icon: "🌱" },
  knowhow: { name: "Know-how", meaning: "Your credit score, your goals, and knowing your numbers", icon: "📖" },
};

export const AREA_MIN = -3;
export const AREA_MAX = 3;

/** Thresholds on the average of the active areas. */
export const TIER_CONFIG = { footingMin: 0, strongMin: 1.5 } as const;

export type TierId = "starting" | "footing" | "strong";

export const TIER_META: Record<TierId, { title: string; line: string }> = {
  starting: { title: "Just getting started", line: "Everybody starts here, and starting is the part most people never do. You just did." },
  footing: { title: "Finding your footing", line: "You have real habits in place. A couple of upgrades and the rest gets a lot easier." },
  strong: { title: "In good shape", line: "Most people would trade places with you. The job now is keeping it boring." },
};

export type Modifiers = Partial<Record<AreaKey, number>>;

export interface AnswerOption {
  id: string;
  label: string;
  /** Lead score points, unchanged from the original quiz. */
  points: number;
  modifiers?: Modifiers;
}

export interface ProfileQuestion {
  key: string;
  options: AnswerOption[];
}

/** Answers are keyed by question key and hold the chosen option id. */
export type Answers = Record<string, string | undefined>;

export interface Profile {
  areas: Record<AreaKey, number>;
  /** Areas that at least one question maps to, in display order. */
  activeAreas: AreaKey[];
  average: number;
  tier: TierId;
  weakestArea: AreaKey | null;
  strongestArea: AreaKey | null;
  /** The original 0 to 100 lead score. */
  leadScore: number;
}

const clamp = (v: number) => Math.max(AREA_MIN, Math.min(AREA_MAX, Math.round(v)));

export function activeAreasFor(questions: ProfileQuestion[]): AreaKey[] {
  const touched = new Set<AreaKey>();
  for (const q of questions) for (const o of q.options) for (const k of Object.keys(o.modifiers ?? {})) touched.add(k as AreaKey);
  return AREA_ORDER.filter((k) => touched.has(k));
}

export function chosenOption(q: ProfileQuestion, answers: Answers): AnswerOption | undefined {
  const id = answers[q.key];
  return id ? q.options.find((o) => o.id === id) : undefined;
}

export function computeLeadScore(questions: ProfileQuestion[], answers: Answers): number {
  let total = 0;
  for (const q of questions) total += chosenOption(q, answers)?.points ?? 0;
  return Math.max(0, Math.min(100, Math.round(total)));
}

export function tierForAverage(avg: number): TierId {
  if (avg >= TIER_CONFIG.strongMin) return "strong";
  if (avg >= TIER_CONFIG.footingMin) return "footing";
  return "starting";
}

export function weakestOf(areas: Record<AreaKey, number>, active: AreaKey[]): AreaKey | null {
  let best: AreaKey | null = null;
  for (const k of WEAKEST_PRIORITY) {
    if (!active.includes(k)) continue;
    if (best === null || areas[k] < areas[best]) best = k;
  }
  return best;
}

export function strongestOf(areas: Record<AreaKey, number>, active: AreaKey[]): AreaKey | null {
  let best: AreaKey | null = null;
  for (const k of ["longgame", "cushion", "debt", "cashflow", "knowhow"] as AreaKey[]) {
    if (!active.includes(k)) continue;
    if (best === null || areas[k] > areas[best]) best = k;
  }
  return best;
}

/** Recompute everything from the full answer set, so changing an earlier answer can never double count. */
export function computeProfile(questions: ProfileQuestion[], answers: Answers): Profile {
  const raw: Record<AreaKey, number> = { cushion: 0, cashflow: 0, debt: 0, longgame: 0, knowhow: 0 };
  for (const q of questions) {
    const mods = chosenOption(q, answers)?.modifiers ?? {};
    for (const [k, v] of Object.entries(mods)) raw[k as AreaKey] += v ?? 0;
  }
  const areas = { cushion: clamp(raw.cushion), cashflow: clamp(raw.cashflow), debt: clamp(raw.debt), longgame: clamp(raw.longgame), knowhow: clamp(raw.knowhow) };
  const activeAreas = activeAreasFor(questions);
  const average = activeAreas.length ? activeAreas.reduce((s, k) => s + areas[k], 0) / activeAreas.length : 0;
  return {
    areas,
    activeAreas,
    average,
    tier: tierForAverage(average),
    weakestArea: weakestOf(areas, activeAreas),
    strongestArea: strongestOf(areas, activeAreas),
    leadScore: computeLeadScore(questions, answers),
  };
}

/** Achievable range per area, for authoring checks. */
export function areaRanges(questions: ProfileQuestion[]): Record<AreaKey, { min: number; max: number }> {
  const out = { cushion: { min: 0, max: 0 }, cashflow: { min: 0, max: 0 }, debt: { min: 0, max: 0 }, longgame: { min: 0, max: 0 }, knowhow: { min: 0, max: 0 } };
  for (const q of questions) {
    for (const k of AREA_ORDER) {
      const vals = q.options.map((o) => o.modifiers?.[k] ?? 0);
      out[k].min += Math.min(...vals);
      out[k].max += Math.max(...vals);
    }
  }
  return out;
}

export const formatMod = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");

/** "+2" on a −3 to +3 scale as a 0 to 100 bar width. */
export const areaPercent = (v: number) => Math.round(((v - AREA_MIN) / (AREA_MAX - AREA_MIN)) * 100);

/** One first move per weakest area. Edit here; no code changes needed. */
export const FIRST_MOVES: Record<AreaKey, string> = {
  cushion: "Open a savings account at a different bank than your checking and set an automatic transfer for the day after payday. Start with any amount, even $25. Out of sight is harder to raid, and a high-yield account pays you to wait.",
  cashflow: "Ask payroll to split your direct deposit so a slice lands in savings before you ever see it. You can't spend what never hits checking.",
  debt: "Call your card company and ask for a lower rate. It takes ten minutes, and people who simply ask get one surprisingly often. Every dollar saved goes to the balance, not to new spending.",
  longgame: "If your job offers a 401(k) match, contribute at least enough to get all of it. Then turn on auto-increase so your contribution rises 1% a year on its own.",
  knowhow: "Pull your credit reports from all three bureaus for free at AnnualCreditReport.com. It's the official site, it's free every week, and most people have never used it.",
};
