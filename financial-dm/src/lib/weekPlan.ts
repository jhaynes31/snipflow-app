import { CAROUSELS_PER_DAY, DAILY_FORMAT_MIX, PROTECTION_MAX_SHARE, TOPIC_REPEAT_WINDOW_DAYS, VIDEOS_PER_DAY } from "./brand";
import { SERIES, VIDEO_FORMATS, type LengthId, type PillarId, type SeriesId, type VideoFormatId } from "./scriptFormats";

/**
 * The Week Planner's pure logic, shared by the server (which plans and
 * stores a week) and the page (which lays the week out). No database and no
 * AI here: the planner decides WHAT gets made each day (topic, fact, format,
 * series); the scripts and carousels themselves are written afterwards, one
 * piece at a time.
 */

// ── Days and weeks ─────────────────────────────────────────────────

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Today's calendar date in a time zone, as YYYY-MM-DD. */
export function ymdInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Days since the epoch for a YYYY-MM-DD, so dates subtract cleanly. */
export function dayNumber(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
}

export function ymdFromDayNumber(n: number): string {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}

export const addDays = (ymd: string, n: number): string => ymdFromDayNumber(dayNumber(ymd) + n);

/** The Monday on or before a date. Weeks start on Monday. */
export function weekStartOf(ymd: string): string {
  const n = dayNumber(ymd);
  const weekday = (new Date(n * 86400000).getUTCDay() + 6) % 7; // Monday = 0
  return ymdFromDayNumber(n - weekday);
}

export const isYmd = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(dayNumber(v));

/** "Mon Mar 2" style labels without a time zone surprise: the date is a calendar date, not an instant. */
export function dayLabel(weekStart: string, day: number, long = false): string {
  const ymd = addDays(weekStart, day);
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", { timeZone: "UTC", weekday: long ? "long" : "short", month: "short", day: "numeric" });
}

export function weekLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  const a = new Date(Date.UTC(y, m - 1, d));
  const b = new Date(a.getTime() + 6 * 86400000);
  const fmt = (x: Date, withYear: boolean) => x.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
  return `${fmt(a, false)} to ${fmt(b, true)}`;
}

// ── Statuses ───────────────────────────────────────────────────────

export const PLAN_STATUSES = [
  { id: "planned", label: "Planned", icon: "📝" },
  { id: "filmed", label: "Filmed", icon: "🎥" },
  { id: "edited", label: "Edited", icon: "✂️" },
  { id: "posted_tiktok", label: "Posted to TikTok", icon: "📱" },
  { id: "posted_youtube", label: "Posted to YouTube", icon: "▶️" },
] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number]["id"];
export const isPlanStatus = (v: unknown): v is PlanStatus => PLAN_STATUSES.some((s) => s.id === v);
export const normalizeStatus = (v: unknown): PlanStatus => (isPlanStatus(v) ? v : "planned");
export const statusLabel = (id: string): string => PLAN_STATUSES.find((s) => s.id === id)?.label ?? "Planned";
/** Carousels are made, not filmed, so they skip the two filming steps. */
export const statusesFor = (kind: PlanKind) => (kind === "carousel" ? PLAN_STATUSES.filter((s) => s.id !== "filmed" && s.id !== "edited") : PLAN_STATUSES);

// ── Slots ──────────────────────────────────────────────────────────

export type PlanKind = "video" | "carousel";

export interface PlanCandidate {
  topic: string;
  pillar: PillarId;
  fact: string;
}

/** One planned piece before it has a script or a carousel. */
export interface PlanSlot {
  day: number;
  slot: number;
  kind: PlanKind;
  format?: VideoFormatId;
  series: SeriesId;
  length: LengthId;
  topic: string;
  pillar: PillarId;
  fact: string;
}

/** When a topic or a topic and fact pair was last used, as day numbers. */
export interface PlanHistory {
  pairLastUsed: Map<string, number>;
  topicLastUsed: Map<string, number>;
}

export const pairKey = (topic: string, fact: string) => `${topic.trim().toLowerCase()}|${fact.trim().toLowerCase()}`;

/** Build the history from rows of past work (plan items, saved scripts, saved carousels). */
export function buildHistory(rows: Array<{ topic: string; fact: string; dayNumber: number }>): PlanHistory {
  const pairLastUsed = new Map<string, number>();
  const topicLastUsed = new Map<string, number>();
  for (const r of rows) {
    const t = r.topic.trim().toLowerCase();
    const k = pairKey(r.topic, r.fact);
    if ((pairLastUsed.get(k) ?? -Infinity) < r.dayNumber) pairLastUsed.set(k, r.dayNumber);
    if ((topicLastUsed.get(t) ?? -Infinity) < r.dayNumber) topicLastUsed.set(t, r.dayNumber);
  }
  return { pairLastUsed, topicLastUsed };
}

/** The series a topic can carry. Ask John is never planned automatically: it needs a real viewer question. */
export function seriesOptionsFor(topic: string, pillar: PillarId): SeriesId[] {
  const base: SeriesId[] = ["terms", "nobody_told_you", "myth_or_math"];
  if (/\b(car|auto|college|student|tuition|fafsa)\b/i.test(topic)) return ["car_college", ...base];
  if (pillar === "paychecks") return ["first_paycheck", ...base];
  return base;
}

/** The daily list of video formats, in filming order (the same format films back to back). */
export function dailyFormats(): VideoFormatId[] {
  const out: VideoFormatId[] = [];
  for (const f of VIDEO_FORMATS) for (let i = 0; i < DAILY_FORMAT_MIX[f.id]; i++) out.push(f.id);
  return out;
}

export const defaultLength = (format: VideoFormatId | undefined): LengthId => (format === "talking" ? "medium" : "short");

export interface PlanWeekOptions {
  candidates: PlanCandidate[];
  history: PlanHistory;
  /** Day number of the week's Monday. */
  weekStartDay: number;
  carouselsPerDay?: number;
  random?: () => number;
}

interface WeekState {
  slots: PlanSlot[];
  seriesCount: Map<SeriesId, number>;
}

function pillarTarget(pillar: PillarId): number {
  return pillar === "protection" ? PROTECTION_MAX_SHARE * 0.8 : (1 - PROTECTION_MAX_SHARE * 0.8) / 7;
}

/**
 * Pick the best topic and fact for one slot. Hard rules: never the same
 * topic twice in one day, and insurance (protection) never past its share of
 * the week. Soft rules, in order of weight: a topic and fact pair not used
 * in the last 90 days, a topic not yet used this week, a topic not used in
 * the last 90 days, and pillars kept in balance. A little randomness keeps
 * two weeks from looking alike.
 */
export function chooseCandidate(
  opts: { candidates: PlanCandidate[]; history: PlanHistory; weekStartDay: number; day: number; totalSlots: number; random?: () => number; excludeTopics?: string[] },
  state: WeekState,
): PlanCandidate | null {
  const random = opts.random ?? Math.random;
  const today = opts.weekStartDay + opts.day;
  const window = TOPIC_REPEAT_WINDOW_DAYS;
  const dayTopics = new Set(state.slots.filter((s) => s.day === opts.day).map((s) => s.topic.toLowerCase()));
  const weekPairs = new Set(state.slots.map((s) => pairKey(s.topic, s.fact)));
  const weekTopicCount = new Map<string, number>();
  const pillarCount = new Map<PillarId, number>();
  for (const s of state.slots) {
    weekTopicCount.set(s.topic.toLowerCase(), (weekTopicCount.get(s.topic.toLowerCase()) ?? 0) + 1);
    pillarCount.set(s.pillar, (pillarCount.get(s.pillar) ?? 0) + 1);
  }
  const protectionCap = Math.floor(opts.totalSlots * PROTECTION_MAX_SHARE);
  const exclude = new Set((opts.excludeTopics ?? []).map((t) => t.toLowerCase()));

  let best: PlanCandidate | null = null;
  let bestScore = -Infinity;
  for (const c of opts.candidates) {
    const t = c.topic.toLowerCase();
    if (dayTopics.has(t) || exclude.has(t)) continue;
    if (c.pillar === "protection" && (pillarCount.get("protection") ?? 0) >= protectionCap) continue;
    const k = pairKey(c.topic, c.fact);
    let score = 0;
    if (weekPairs.has(k)) score -= 2000;
    const pairAge = today - (opts.history.pairLastUsed.get(k) ?? -Infinity);
    if (pairAge < window) score -= 500 - Math.max(0, pairAge) * 2;
    score -= 100 * (weekTopicCount.get(t) ?? 0);
    const topicAge = today - (opts.history.topicLastUsed.get(t) ?? -Infinity);
    if (topicAge < window) score -= 20 - Math.max(0, topicAge) / 9;
    const share = state.slots.length ? (pillarCount.get(c.pillar) ?? 0) / state.slots.length : 0;
    score += (pillarTarget(c.pillar) - share) * 200;
    score += random() * 10;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** The least used series this week among the ones the topic allows. */
export function chooseSeries(topic: string, pillar: PillarId, state: WeekState, random: () => number = Math.random): SeriesId {
  const options = seriesOptionsFor(topic, pillar);
  let best: SeriesId = options[0];
  let bestScore = Infinity;
  for (const s of options) {
    const score = (state.seriesCount.get(s) ?? 0) + random() * 0.9;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

/**
 * Plan a whole week: seven days of VIDEOS_PER_DAY videos in the daily
 * format mix plus one or two carousels a day. Deterministic when a seeded
 * `random` is passed, so the tests can check it.
 */
export function planWeekSlots(opts: PlanWeekOptions): PlanSlot[] {
  const random = opts.random ?? Math.random;
  const perDay = Math.min(CAROUSELS_PER_DAY.max, Math.max(CAROUSELS_PER_DAY.min, Math.round(opts.carouselsPerDay ?? CAROUSELS_PER_DAY.max)));
  const totalSlots = 7 * (VIDEOS_PER_DAY + perDay);
  const state: WeekState = { slots: [], seriesCount: new Map() };
  for (let day = 0; day < 7; day++) {
    const kinds: Array<{ kind: PlanKind; format?: VideoFormatId }> = [...dailyFormats().map((format) => ({ kind: "video" as const, format })), ...Array.from({ length: perDay }, () => ({ kind: "carousel" as const }))];
    kinds.forEach(({ kind, format }, slot) => {
      const c = chooseCandidate({ candidates: opts.candidates, history: opts.history, weekStartDay: opts.weekStartDay, day, totalSlots, random }, state);
      if (!c) return;
      const series = chooseSeries(c.topic, c.pillar, state, random);
      state.seriesCount.set(series, (state.seriesCount.get(series) ?? 0) + 1);
      state.slots.push({ day, slot, kind, format, series, length: defaultLength(format), topic: c.topic, pillar: c.pillar, fact: c.fact });
    });
  }
  return state.slots;
}

// ── Filming queue ──────────────────────────────────────────────────

/** How many videos John films before the queue suggests a fresh shirt. */
export const VIDEOS_PER_SHIRT = 3;

export interface QueueGroup<T> {
  format: VideoFormatId;
  label: string;
  /** Batches of videos that share one shirt. */
  batches: Array<{ shirt: number; items: T[] }>;
}

/**
 * The day's videos in filming order: grouped by format so the setup only
 * changes three times, and split into shirt batches so videos posted the
 * same day do not all look like one sitting.
 */
export function buildFilmingQueue<T extends { format?: VideoFormatId; kind: PlanKind }>(items: T[]): QueueGroup<T>[] {
  const groups: QueueGroup<T>[] = [];
  let shirt = 0;
  for (const f of VIDEO_FORMATS) {
    const mine = items.filter((i) => i.kind === "video" && i.format === f.id);
    if (!mine.length) continue;
    const batches: Array<{ shirt: number; items: T[] }> = [];
    for (let i = 0; i < mine.length; i += VIDEOS_PER_SHIRT) {
      shirt += 1;
      batches.push({ shirt, items: mine.slice(i, i + VIDEOS_PER_SHIRT) });
    }
    groups.push({ format: f.id, label: f.label, batches });
  }
  return groups;
}

export const seriesName = (id: SeriesId) => SERIES.find((s) => s.id === id)?.label ?? id;
