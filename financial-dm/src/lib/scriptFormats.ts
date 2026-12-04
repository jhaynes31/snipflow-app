import { SCRIPT_OPENER, SCRIPT_SIGNOFF, SCRIPT_WORDS } from "./brand";

/**
 * Client safe definitions shared by the script tool, the saved library,
 * the Week Planner, and the prompts: the content pillars, the three video
 * formats, the six series, the length targets, and the run time math.
 */

// ── Pillars ────────────────────────────────────────────────────────

export const PILLARS = [
  { id: "paychecks", label: "Jobs, paychecks and budgeting", blurb: "Reading a pay stub, the 50/30/20 split, irregular income" },
  { id: "saving", label: "Saving", blurb: "Emergency funds, high yield savings, CDs, sinking funds" },
  { id: "debt", label: "Debt", blurb: "Snowball vs avalanche, how interest works, minimum payment traps" },
  { id: "credit", label: "Credit", blurb: "What moves a credit score, credit reports, secured cards" },
  { id: "banking", label: "Banking basics", blurb: "Overdraft fees, checking vs savings, picking a bank" },
  { id: "investing", label: "Investing basics", blurb: "Index funds, compound growth, retirement accounts in plain terms" },
  { id: "everyday", label: "Everyday money", blurb: "Buying a first car, paying for college, subscriptions, avoiding scams" },
  { id: "protection", label: "Protecting what you have", blurb: "Insurance as an occasional tip, about 1 in 10 pieces at most" },
] as const;
export type PillarId = (typeof PILLARS)[number]["id"];
export const PILLAR_IDS = PILLARS.map((p) => p.id) as PillarId[];
export const isPillarId = (v: unknown): v is PillarId => (PILLAR_IDS as string[]).includes(String(v));
export const pillarLabel = (id: string | undefined | null): string => PILLARS.find((p) => p.id === id)?.label ?? "";

// ── Video formats ──────────────────────────────────────────────────

export const VIDEO_FORMATS = [
  { id: "talking", label: "Talking to camera", short: "Talking", blurb: "Full word for word script for the teleprompter.", perDay: 5 },
  { id: "overlay", label: "On screen with voiceover", short: "Voiceover", blurb: "Voiceover lines plus on screen text cards and b roll ideas.", perDay: 3 },
  { id: "freeflow", label: "Free flowing", short: "Free flow", blurb: "A loose outline: hook, opener, 3 to 4 talking points, sign off.", perDay: 2 },
] as const;
export type VideoFormatId = (typeof VIDEO_FORMATS)[number]["id"];
export const isVideoFormat = (v: unknown): v is VideoFormatId => VIDEO_FORMATS.some((f) => f.id === v);
export const normalizeFormat = (v: unknown): VideoFormatId => (isVideoFormat(v) ? v : "talking");
export const formatLabel = (id: string | undefined | null): string => VIDEO_FORMATS.find((f) => f.id === id)?.label ?? "";

// ── Series ─────────────────────────────────────────────────────────

export const SERIES = [
  { id: "terms", label: "Money Terms Made Easy", structure: "One confusing term, a plain definition, a real life example." },
  { id: "nobody_told_you", label: "Money Stuff Nobody Told You", structure: "One lesser known fact, why it matters, what to do with it." },
  { id: "myth_or_math", label: "Myth or Math", structure: "A common money belief, then the numbers that confirm or bust it." },
  { id: "first_paycheck", label: "First Paycheck Files", structure: "Jobs, pay stubs, taxes taken out, first budget." },
  { id: "car_college", label: "Car and College Money", structure: "Car loans, insurance costs, student loans, saving for school." },
  { id: "ask_john", label: "Ask John", structure: "Answers a real viewer question from the comments." },
] as const;
export type SeriesId = (typeof SERIES)[number]["id"];
export const isSeriesId = (v: unknown): v is SeriesId => SERIES.some((s) => s.id === v);
export const normalizeSeries = (v: unknown): SeriesId => (isSeriesId(v) ? v : "nobody_told_you");
export const seriesLabel = (id: string | undefined | null): string => SERIES.find((s) => s.id === id)?.label ?? "";

/** How each series shapes the body of a script. Read by the prompt. */
export const SERIES_RULES: Record<SeriesId, string> = {
  terms: `SERIES: Money Terms Made Easy. The whole video is ONE confusing money term. Body order: name the term and say that nobody explains it; give the plain definition in one sentence a 16 year old would follow; give a real life example with dollar figures drawn from the supporting fact or everyday life (a paycheck, a card statement, a car loan); say the one thing to do with that knowledge.`,
  nobody_told_you: `SERIES: Money Stuff Nobody Told You. Body order: state the lesser known fact from the supporting fact as something nobody told the viewer; explain why it matters to the viewer's situation in plain words; give the practical move to make with it this week.`,
  myth_or_math: `SERIES: Myth or Math. Body order: state the common belief the way people actually say it; say "myth or math?" and sit on the question for a beat; walk the numbers using only the supporting fact and the figures supplied (no new statistics), so the viewer sees whether the belief holds; give the verdict in one line and the move that follows.`,
  first_paycheck: `SERIES: First Paycheck Files. The viewer is at or near their first job. Body order: name the moment (the first pay stub, the first deduction, the first rent payment); explain the one thing on it they were never taught; show it with the numbers from a realistic first paycheck; give the first small habit to start now.`,
  car_college: `SERIES: Car and College Money. The viewer is thinking about a car, a loan, insurance, college, or student loans. Body order: name the decision in front of them; explain how the thing actually works in plain words; show the real cost with the supporting fact; give the one question to ask or move to make before signing anything.`,
  ask_john: `SERIES: Ask John. A viewer asked the question supplied in the message. Body order: read the question back in your own words so the viewer feels heard; answer it plainly, using the supporting fact where it fits; add the one thing they did not ask but need to know; thank them for asking and invite more questions in the comments (that invitation is part of the body, not the call to action).`,
};

// ── Length ─────────────────────────────────────────────────────────

export const LENGTHS = [
  { id: "short", label: "About 1 minute", minutes: 1, words: { min: 150, max: 200 } },
  { id: "medium", label: "About 2 minutes", minutes: 2, words: { min: 260, max: 330 } },
  { id: "long", label: "About 3 minutes", minutes: 3, words: { min: 380, max: SCRIPT_WORDS.max } },
] as const;
export type LengthId = (typeof LENGTHS)[number]["id"];
export const normalizeLength = (v: unknown): LengthId => (LENGTHS.some((l) => l.id === v) ? (v as LengthId) : "medium");
export const lengthFor = (id: string | undefined | null) => LENGTHS.find((l) => l.id === id) ?? LENGTHS[1];

// ── Run time ───────────────────────────────────────────────────────

export function wordCount(text: string): number {
  return (text || "").trim().split(/\s+/).filter(Boolean).length;
}

/** Seconds to speak the text at John's pace. */
export function estimateSeconds(text: string, wpm: number = SCRIPT_WORDS.perMinute): number {
  const words = wordCount(text);
  return words ? Math.round((words / wpm) * 60) : 0;
}

/** "about 1 min 40 sec", or "under 30 sec". */
export function formatRunTime(seconds: number): string {
  if (seconds <= 0) return "no words yet";
  if (seconds < 30) return "under 30 sec";
  const m = Math.floor(seconds / 60);
  const s = Math.round((seconds % 60) / 10) * 10;
  if (m === 0) return `about ${s} sec`;
  if (s === 0 || s === 60) return `about ${s === 60 ? m + 1 : m} min`;
  return `about ${m} min ${s} sec`;
}

/** True when the spoken length sits inside the 1 to 3 minute target. */
export function withinTarget(seconds: number): boolean {
  return seconds >= 55 && seconds <= 190;
}

// ── Composition ────────────────────────────────────────────────────

export interface ScriptPieces {
  hook: string;
  body: string;
  /** The chosen call to action, spoken before the sign off, or empty. */
  callToAction?: string;
}

/** The fixed lines every video carries. */
export const SCRIPT_LINES = { opener: SCRIPT_OPENER, signoff: SCRIPT_SIGNOFF } as const;

/** hook → opener → body → (call to action) → sign off, as one spoken script. */
export function composeFullScript({ hook, body, callToAction }: ScriptPieces): string {
  return [hook, SCRIPT_OPENER, body, callToAction, SCRIPT_SIGNOFF].map((s) => (s || "").trim()).filter(Boolean).join("\n\n");
}

/** What the prompter and the Studio read: the hook, then everything John says until the sign off, then the sign off. */
export function prompterParts({ hook, body, callToAction }: ScriptPieces): { hook: string; body: string; cta: string } {
  return { hook: (hook || "").trim(), body: [SCRIPT_OPENER, body, callToAction].map((s) => (s || "").trim()).filter(Boolean).join("\n\n"), cta: SCRIPT_SIGNOFF };
}

/** Lines for the overlay format: what John says, what the screen shows, what plays behind it. */
export interface VoiceoverLine {
  say: string;
  onScreen: string;
  broll: string;
}

/** The spoken text of an overlay script, for run time and the prompter. */
export function voiceoverText(lines: VoiceoverLine[]): string {
  return lines.map((l) => l.say.trim()).filter(Boolean).join("\n\n");
}

/** The outline of a free flowing video, as John would read it on a card. */
export function outlineText(points: string[]): string {
  return points.map((p, i) => `${i + 1}. ${p.trim()}`).join("\n");
}

/**
 * Split a full spoken script back into prompter parts. Scripts made after
 * the rebrand end with the sign off, so the sign off is the last part and
 * the body is everything between the hook and it. Older scripts fall back
 * to hook, the rest, and the call to action.
 */
export function splitFullScript(full: string, hook: string, callToAction: string): { hook: string; body: string; cta: string } {
  const text = (full || "").trim();
  const h = (hook || "").trim();
  let rest = h && text.toLowerCase().startsWith(h.toLowerCase()) ? text.slice(h.length).trim() : text;
  const signoff = SCRIPT_SIGNOFF.trim();
  if (rest.toLowerCase().endsWith(signoff.toLowerCase())) {
    rest = rest.slice(0, rest.length - signoff.length).trim();
    return { hook: h, body: rest, cta: signoff };
  }
  return { hook: h, body: rest, cta: (callToAction || "").trim() };
}
