import { createServerFn } from "@tanstack/react-start";
import { BRAND_NAME, BRAND_TAGLINE } from "~/lib/brand";
import { sql } from "~/db";
import { requireAdmin } from "~/server/auth";
import {
  CAPTION_OPTIONS_RULES,
  CTA_OPTIONS_RULES,
  FORMATTING_RULES,
  HASHTAG_RULES,
  VARIETY_RULES,
  buildVoiceBlock,
  callClaude,
  cleanText,
  normalizeCaptions,
  normalizeHashtags,
  normalizeTone,
  parseJsonReply,
} from "./contentVoice";
import { topicPromptLines } from "./topics";

import { normalizeHookType } from "~/lib/scriptUtils";
import { SERIES_RULES, composeFullScript, estimateSeconds, lengthFor, normalizeFormat, normalizeLength, normalizeSeries, outlineText, voiceoverText, type LengthId, type SeriesId, type VideoFormatId, type VoiceoverLine } from "~/lib/scriptFormats";
import { SCRIPT_OPENER, SCRIPT_SIGNOFF } from "~/lib/brand";
import { friendlyError } from "~/server/publicError";

// Topic rolling now lives in ./topics (one pool for every generator). These
// re exports keep older imports working.
export { getRandomTopics, type TopicPick } from "./topics";

// ── Types ──────────────────────────────────────────────────────────

export interface ScriptInput {
  topic: string;
  fact: string;
  /** The viewer situation this video speaks to (see topics.ts). */
  painPoint: string;
  tone: string;
  hookType: string;
  targetViewer: string;
  payoff: string;
  /** Talking to camera, voiceover with on screen text, or a free flowing outline. */
  format: VideoFormatId;
  /** Which series this video belongs to; sets the body's structure. */
  series: SeriesId;
  /** About 1, 2, or 3 minutes. */
  length: LengthId;
  /** Ask John only: the viewer's question, in their words. */
  viewerQuestion?: string;
}

export interface HookOption {
  text: string;
  /** Canonical mechanism: curiosity_gap, direct_callout, contrarian, number_specific. */
  hookType: string;
}

export interface ScriptResult {
  topic: string;
  fact: string;
  painPoint: string;
  tone: string;
  format: VideoFormatId;
  series: SeriesId;
  length: LengthId;
  viewerQuestion: string;
  /** Mechanism of the currently selected hook. */
  hookType: string;
  targetViewer: string;
  payoff: string;
  title: string;
  /** The currently selected hook (defaults to hooks[0]). */
  hook: string;
  /** 2 to 3 hook options, each a different mechanism. */
  hooks: HookOption[];
  /** The body only: what John says between the opener and the sign off. */
  scriptBody: string;
  /** Full spoken script: hook, opener, body, sign off (the call to action is added by the client when John keeps it). */
  script: string;
  /** Voiceover format: what to say, what the screen shows, what plays behind it. Empty for other formats. */
  voiceover: VoiceoverLine[];
  /** Free flowing format: 3 to 4 talking points. Empty for other formats. */
  outline: string[];
  /** Seconds to speak the full script at John's pace (the length target for a free flowing video). */
  runTimeSeconds: number;
  /** The chosen call to action, or "" when John leaves it out. */
  callToAction: string;
  /** 2 to 3 call to action options with different asks. */
  callToActions: string[];
  /** The currently selected caption (defaults to captions[0]). */
  caption: string;
  /** 2 to 3 caption options. */
  captions: string[];
  hashtags: string[];
}

export interface SavedScript {
  id: number;
  title: string;
  hook: string;
  /** The body only (older rows: the script minus its hook line). */
  script: string;
  callToAction: string;
  caption: string;
  hashtags: string[];
  topic: string;
  tone: string;
  fact: string;
  painPoint: string;
  kind: "script";
  hookType: string;
  targetViewer: string;
  payoff: string;
  format: VideoFormatId;
  series: SeriesId;
  length: LengthId;
  viewerQuestion: string;
  voiceover: VoiceoverLine[];
  outline: string[];
  runTimeSeconds: number;
  createdAt: string;
}

// Hook mechanism helpers and composeScript are client safe and live in
// ~/lib/scriptUtils; re exported here for older imports.
export {
  HOOK_TYPE_LABELS,
  HOOK_TYPE_VALUES,
  composeScript,
  normalizeHookType,
} from "~/lib/scriptUtils";

// ── Prompt pieces ──────────────────────────────────────────────────

/**
 * The hook rule and its self check. This block is deliberately kept intact:
 * it enforces one mechanism per hook, first line, under 12 words, banned
 * openers, and an explicit self check. If hooks feel weak, look at how the
 * topic, pain point, target viewer, and payoff reach the prompt, not here.
 */
const HOOK_RULE_BLOCK = `HOOK GENERATION RULE (strict, applies to every hook you produce):
- The user picks a hook_type from: curiosity_gap, direct_callout, contrarian, number_specific, or mix. When it is mix, YOU choose the single best mechanism for this hook and report which one you used in the "used_hook_type" field.
- The hook must be the FIRST LINE of the spoken script and UNDER 12 WORDS. It must, in its first 1 to 2 seconds of reading, either create a curiosity gap, name the exact viewer situation, make a contrarian claim, or lead with a concrete number or timeframe.
- Match the declared hook_type exactly:
  * curiosity_gap: state a surprising fact or a striking result WITHOUT yet giving the reason. The viewer must be left wanting the why. Withhold the explanation.
  * direct_callout: open with "If you" or "If your" and name the EXACT target viewer situation, then imply the consequence they have not considered. No generic openers.
  * contrarian: state the counter intuitive claim as plain fact, directly and confidently. No "actually", no "surprisingly", no hedging words.
  * number_specific: lead with a concrete number, dollar amount, or timeframe within the FIRST 5 WORDS of the hook.
- BANNED generic openers, never use these and regenerate if you produce one: "Let's talk about", "Here's what you need to know", "Did you know", "In this video".
- The hook must be answerable as "What does this make the viewer want to know?" If there is no clear gap or named situation or surprising claim, the hook failed, so regenerate it.
- target_viewer names exactly who this hook is for. Aim the hook at that person and, for direct_callout, name their exact situation.
- payoff is INTERNAL ONLY. It names what the video actually delivers. The hook must promise that area and nothing the script will not deliver, so the viewer is not tricked. NEVER write the payoff itself into the hook, and never reveal payoff as a label, heading, or internal note in the output.

SELF CHECK (do this before finalizing the hook and regenerate until all are yes):
  (a) Does this hook match its declared hook_type?
  (b) Does it avoid every banned generic opener?
  (c) Would a viewer with no context want to know what happens next?
  If any answer is no, write a new hook and recheck.`;

/**
 * Three hook options per package. The first uses the chosen hook_type (or the
 * best fit when it is "mix"); the other two use DIFFERENT mechanisms so John
 * can compare approaches side by side. Same rule, same self check for each.
 */
const HOOK_OPTIONS_BLOCK = `HOOK OPTIONS (required): Produce THREE hook options in a "hooks" array, each an object with "hook" and "hookType" (one of curiosity_gap, direct_callout, contrarian, number_specific).
- hooks[0] uses the user's chosen hook_type. When the chosen hook_type is mix, choose the best fit and report it in hookType.
- hooks[1] and hooks[2] each use a DIFFERENT mechanism from hooks[0] and from each other, so the three hooks together cover three distinct mechanisms.
- Every one of the three must independently pass the HOOK GENERATION RULE and the SELF CHECK above, aim at the same target viewer, and work as the first spoken line of the same script.
- Write the script so that it opens with hooks[0] verbatim. Any of the three hooks must be able to replace that first line without changing the rest of the script.`;

/** Added on top of the hook rule: the rebrand asks for hooks that are punchier and more specific. */
const HOOK_PUNCH_BLOCK = `PUNCH (applies to all three hooks, on top of the rule above): Prefer 6 to 9 words. Every hook names something concrete: a dollar figure, a line on a pay stub, a specific situation ("your first car loan"), a specific belief ("renting is throwing money away"). No abstract nouns like "financial freedom", "wealth", or "your future". Say it the way a friend would blurt it out, not the way a headline reads.`;

/**
 * Every video has the same spine: hook, then John's opener, then the body,
 * then the sign off. The AI writes only the hooks and the body; the opener
 * and sign off are fixed lines added in code, so they never drift.
 */
const STRUCTURE_BLOCK = `STRUCTURE (fixed, every video): the spoken video runs hook → "${SCRIPT_OPENER}" → body → "${SCRIPT_SIGNOFF}". You write the hooks and the BODY only. Do not write the opener or the sign off anywhere in the body, do not greet the viewer or introduce John in the body (the opener already did), and do not say goodbye at the end (the sign off does). The body must read naturally right after the opener and right before the sign off.
- The body must NOT contain the call to action; that is chosen separately from the options below and John may leave it out, so the body has to land on its own.
- ONE idea per video. If a second idea shows up, cut it.
- All pieces must read as ONE cohesive posting set for the same video: same voice, same tone, same single topic, fact, and pain point.`;

function formatRequirements(format: VideoFormatId, length: LengthId): string {
  const len = lengthFor(length);
  const bodyWords = { min: Math.max(100, len.words.min - 30), max: Math.max(140, len.words.max - 30) };
  switch (format) {
    case "overlay":
      return `FORMAT: JOHN ON SCREEN WITH VOICEOVER AND ON SCREEN TEXT (about ${len.minutes} minute${len.minutes > 1 ? "s" : ""}). The body is delivered as voiceover lines, each paired with an on screen text card and a b roll idea. Return "lines": an array of 6 to 10 objects, in order, each with:
- "say": one or two spoken sentences of voiceover (the lines together are the body, ${bodyWords.min} to ${bodyWords.max} spoken words in total, in John's voice, speaking to the pain point early and teaching the key point with the supporting fact).
- "onScreen": the text card shown while that line plays, 8 words or fewer, plain words, no hashtags, no emoji. It reinforces the line without repeating it word for word.
- "broll": what to show behind it, one short phrase a stock site would understand (for example "hand opening a pay stub at a kitchen table"), or "John to camera" when his face should be on screen for that line.
TITLE: a short, catchy title for the post (a few words).`;
    case "freeflow":
      return `FORMAT: FREE FLOWING (about ${len.minutes} minute${len.minutes > 1 ? "s" : ""} on camera, no word for word script). John will talk from an outline. Return "points": an array of exactly 3 or 4 talking points, in order. Each point is one or two plain sentences John can glance at and riff from: the idea, the number or example to mention (only from the supporting fact), and what to say about it. Together the points are the body, speaking to the pain point first and teaching the key point with the supporting fact. Do not write a script.
TITLE: a short, catchy title for the post (a few words).`;
    default:
      return `FORMAT: TALKING TO CAMERA (about ${len.minutes} minute${len.minutes > 1 ? "s" : ""}). Return "body": the full word for word body, ${bodyWords.min} to ${bodyWords.max} words, spoken by John directly to the viewer, in short spoken sentences. Speak to the pain point early so the viewer feels seen, teach the key point clearly using the supporting fact, and keep it engaging and honest.
TITLE: a short, catchy title for the post (a few words).`;
  }
}

function jsonShape(format: VideoFormatId): string {
  const hooks = `"hooks": [ { "hook": "First hook, under 12 words, using the chosen hook_type", "hookType": "mechanism used" }, { "hook": "Second hook, a different mechanism", "hookType": "mechanism used" }, { "hook": "Third hook, a third mechanism", "hookType": "mechanism used" } ]`;
  const tail = `"callToActions": ["Call to action option one", "Call to action option two", "Call to action option three"], "captions": ["Caption option one", "Caption option two", "Caption option three"], "hashtags": ["#HashtagOne", "#HashtagTwo", "#HashtagThree"]`;
  if (format === "overlay") return `{ "title": "Catchy title here", ${hooks}, "lines": [ { "say": "voiceover sentence", "onScreen": "eight words or fewer", "broll": "what plays behind it" } ], ${tail} }`;
  if (format === "freeflow") return `{ "title": "Catchy title here", ${hooks}, "points": ["Talking point one", "Talking point two", "Talking point three"], ${tail} }`;
  return `{ "title": "Catchy title here", ${hooks}, "body": "The full body here, no hook, no opener, no sign off", ${tail} }`;
}

function buildScriptSystemPrompt(tone: string, format: VideoFormatId, series: SeriesId, length: LengthId): string {
  return `You are writing a complete posting package for ${BRAND_NAME}, the creator of "${BRAND_TAGLINE}". John records short videos (1 to 3 minutes) that break money down for beginners. Everything you write is spoken or posted by the character described below.

${buildVoiceBlock({ tone, medium: "script" })}

Write a complete, cohesive posting package for the given topic, using the supporting fact as the talking point and the pain point as the viewer's situation to speak to. The package includes the video's body plus three hook options, the call to action, caption options, and hashtags, all derived from the same topic, fact, pain point, and tone so they read as one coherent set for the same video.

${STRUCTURE_BLOCK}

${SERIES_RULES[series]}

${formatRequirements(format, length)}

${HOOK_RULE_BLOCK}

${HOOK_OPTIONS_BLOCK.replace("- Write the script so that it opens with hooks[0] verbatim. Any of the three hooks must be able to replace that first line without changing the rest of the script.", "- The body must read naturally after any of the three hooks and after the fixed opener.")}

${HOOK_PUNCH_BLOCK}

${CTA_OPTIONS_RULES}

${CAPTION_OPTIONS_RULES}
Captions must not restate any of the three hooks' wording.

${HASHTAG_RULES}

${VARIETY_RULES} Keep each package distinct in structure and wording.

${FORMATTING_RULES}

Respond with valid JSON only, with no other text and no markdown fences. Use exactly this shape:
${jsonShape(format)}`;
}

function buildHooksOnlySystemPrompt(tone: string): string {
  return `You are writing replacement hooks for an existing short video by ${BRAND_NAME}, the creator of "${BRAND_TAGLINE}". The body, call to action, caption, and hashtags are FIXED and must not be rewritten. Your only job is three new opening hooks. Each is the very first spoken line; right after it John says "${SCRIPT_OPENER}" and then the fixed body.

${buildVoiceBlock({ tone, medium: "script" })}

${HOOK_RULE_BLOCK}

${HOOK_OPTIONS_BLOCK.replace(
    "- Write the script so that it opens with hooks[0] verbatim. Any of the three hooks must be able to replace that first line without changing the rest of the script.",
    "- Each hook must lead naturally into the opener and the fixed body. Do not repeat the hooks the user says they already have; find new angles.",
  )}

${HOOK_PUNCH_BLOCK}

${FORMATTING_RULES}

Respond with valid JSON only, with no other text and no markdown fences. Use exactly this shape:
{ "hooks": [ { "hook": "...", "hookType": "mechanism used" }, { "hook": "...", "hookType": "mechanism used" }, { "hook": "...", "hookType": "mechanism used" } ] }`;
}

function scriptUserContent(data: {
  topic: string;
  fact: string;
  painPoint: string;
  hookType: string;
  targetViewer: string;
  payoff: string;
  series?: SeriesId;
  viewerQuestion?: string;
}): string {
  const question = data.series === "ask_john" ? `\nViewer question (Ask John; read it back in your own words, then answer it): ${cleanText(data.viewerQuestion) || "the viewer asked, in short, about the pain point above"}` : "";
  return `${topicPromptLines(data)}

Hook type: ${normalizeHookType(data.hookType) || "mix"}
Target viewer: ${(data.targetViewer || "").trim() || "no target written, infer the most likely viewer from the pain point"}
What this video delivers (payoff, internal only, do not reveal in the hook): ${data.payoff}${question}`;
}

/** Pull the body out of a reply, whatever the format, plus the per format extras. */
function parseBody(parsed: { body?: unknown; script?: unknown; scriptBody?: unknown; lines?: unknown; points?: unknown }, format: VideoFormatId, hook: string): { body: string; voiceover: VoiceoverLine[]; outline: string[] } {
  if (format === "overlay") {
    const voiceover = (Array.isArray(parsed.lines) ? parsed.lines : [])
      .map((l) => {
        const o = (l ?? {}) as { say?: unknown; onScreen?: unknown; broll?: unknown };
        return { say: cleanText(o.say), onScreen: cleanText(o.onScreen), broll: cleanText(o.broll) };
      })
      .filter((l) => l.say)
      .slice(0, 12);
    if (voiceover.length) return { body: voiceoverText(voiceover), voiceover, outline: [] };
  }
  if (format === "freeflow") {
    const outline = (Array.isArray(parsed.points) ? parsed.points : []).map(cleanText).filter(Boolean).slice(0, 4);
    if (outline.length) return { body: outlineText(outline), voiceover: [], outline };
  }
  const raw = cleanText(parsed.body) || cleanText(parsed.scriptBody) || stripLeadingHook(cleanText(parsed.script), hook);
  return { body: stripFixedLines(raw), voiceover: [], outline: [] };
}

/** The model sometimes writes the opener or the sign off into the body anyway; they are added in code, so strip them. */
export function stripFixedLines(body: string): string {
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]");
  return body
    .replace(new RegExp(`^\\s*${esc(SCRIPT_OPENER)}\\s*`, "i"), "")
    .replace(new RegExp(`\\s*${esc(SCRIPT_SIGNOFF)}\\s*$`, "i"), "")
    .trim();
}

/** Run time: the spoken words at John's pace, or the length target for a free flowing outline. */
function runTime(format: VideoFormatId, length: LengthId, fullScript: string): number {
  return format === "freeflow" ? lengthFor(length).minutes * 60 : estimateSeconds(fullScript);
}

// ── Parsing helpers ────────────────────────────────────────────────

function parseHooks(
  raw: unknown,
  requestedType: string,
  fallbackHook?: unknown,
  fallbackType?: unknown,
): HookOption[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: HookOption[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const obj = (item ?? {}) as { hook?: unknown; text?: unknown; hookType?: unknown };
    const text = cleanText(obj.hook ?? obj.text);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, hookType: normalizeHookType(obj.hookType) });
    if (out.length === 3) break;
  }
  if (out.length === 0) {
    const text = cleanText(fallbackHook);
    if (text) out.push({ text, hookType: normalizeHookType(fallbackType) });
  }
  // The first option should carry the requested mechanism when the model
  // omitted it (and the request was not "mix").
  const req = normalizeHookType(requestedType);
  if (out[0] && !out[0].hookType && req && req !== "mix") out[0].hookType = req;
  return out;
}

/** Remove the hook line from the front of a script when it starts with it. */
export function stripLeadingHook(script: string, hook: string): string {
  const s = cleanText(script);
  const h = cleanText(hook);
  if (!s || !h) return s;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ns = norm(s);
  const nh = norm(h);
  if (!nh || !ns.startsWith(nh)) return s;
  // Walk the original string until we have consumed the hook's word count.
  const words = nh.split(" ").length;
  let count = 0;
  let idx = 0;
  const re = /[a-z0-9]+/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    count += 1;
    if (count === words) {
      idx = m.index + m[0].length;
      break;
    }
  }
  return s.slice(idx).replace(/^[\s.,;:!?'"”’)]+/, "").trim();
}

// ── Server Functions ───────────────────────────────────────────────

export const generateScript = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: ScriptInput) => d)
  .handler(async ({ data }): Promise<ScriptResult | null> => generateScriptCore(data));

/** The script tool's one AI call, also used by the Week Planner. Server only. */
export async function generateScriptCore(data: ScriptInput): Promise<ScriptResult | null> {
  {
    const tone = normalizeTone(data.tone);
    const format = normalizeFormat(data.format);
    const series = normalizeSeries(data.series);
    const length = normalizeLength(data.length);
    const viewerQuestion = cleanText(data.viewerQuestion).slice(0, 600);
    // The payoff is internal only: if John did not type one, fall back to the
    // supporting fact so the model still knows what the video delivers.
    const payoff = (data.payoff || "").trim() || data.fact;
    const painPoint = cleanText(data.painPoint);

    const text = await callClaude({
      tag: "scriptGenerator",
      system: buildScriptSystemPrompt(tone, format, series, length),
      user: scriptUserContent({ ...data, painPoint, payoff, series, viewerQuestion }),
      maxTokens: 2600,
    });
    const parsed = parseJsonReply<{
      title?: unknown;
      hooks?: unknown;
      hook?: unknown;
      used_hook_type?: unknown;
      body?: unknown;
      script?: unknown;
      scriptBody?: unknown;
      lines?: unknown;
      points?: unknown;
      callToActions?: unknown;
      callToAction?: unknown;
      captions?: unknown;
      caption?: unknown;
      hashtags?: unknown;
    }>(text, "scriptGenerator");
    if (!parsed) return null;
    const callToActions = normalizeCaptions(parsed.callToActions, parsed.callToAction);

    const hooks = parseHooks(parsed.hooks, data.hookType, parsed.hook, parsed.used_hook_type);
    const hook = hooks[0]?.text ?? "";
    const { body: scriptBody, voiceover, outline } = parseBody(parsed, format, hook);
    if (!scriptBody) return null;
    const captions = normalizeCaptions(parsed.captions, parsed.caption);
    const script = composeFullScript({ hook, body: scriptBody });

    return {
      topic: data.topic,
      fact: data.fact,
      painPoint,
      tone,
      format,
      series,
      length,
      viewerQuestion,
      hookType: hooks[0]?.hookType || normalizeHookType(data.hookType) || "mix",
      targetViewer: data.targetViewer,
      payoff,
      title: cleanText(parsed.title),
      hook,
      hooks,
      scriptBody,
      script,
      voiceover,
      outline,
      runTimeSeconds: runTime(format, length, script),
      callToAction: callToActions[0] ?? "",
      callToActions,
      caption: captions[0] ?? "",
      captions,
      hashtags: normalizeHashtags(parsed.hashtags),
    };
  }
}

export interface RegenerateHooksInput {
  topic: string;
  fact: string;
  painPoint: string;
  tone: string;
  hookType: string;
  targetViewer: string;
  payoff: string;
  series?: SeriesId;
  viewerQuestion?: string;
  title: string;
  scriptBody: string;
  /** Hooks John already has, so the new set finds different angles. */
  previousHooks: string[];
}

/**
 * Re roll ONLY the hooks. The script, call to action, caption, and hashtags
 * are left exactly as they are; the client swaps the returned options in.
 */
export const regenerateHooks = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: RegenerateHooksInput) => d)
  .handler(async ({ data }): Promise<HookOption[] | null> => {
    const tone = normalizeTone(data.tone);
    const payoff = (data.payoff || "").trim() || data.fact;
    const previous = (data.previousHooks || []).map(cleanText).filter(Boolean);
    const user = `${scriptUserContent({ ...data, payoff })}

Title of the video: ${cleanText(data.title) || "untitled"}

FIXED BODY (after the hook John says "${SCRIPT_OPENER}", then this):
${cleanText(data.scriptBody)}

Hooks the user already has (do not repeat these or lightly reword them):
${previous.length ? previous.map((h) => `- ${h}`).join("\n") : "- none yet"}`;

    const text = await callClaude({
      tag: "scriptGenerator.hooks",
      system: buildHooksOnlySystemPrompt(tone),
      user,
      maxTokens: 600,
    });
    const parsed = parseJsonReply<{ hooks?: unknown }>(text, "scriptGenerator.hooks");
    if (!parsed) return null;
    const hooks = parseHooks(parsed.hooks, data.hookType);
    return hooks.length ? hooks : null;
  });

// ── Re roll one section ─────────────────────────────────────────────

export type ScriptPart = "title" | "script" | "callToAction" | "captions" | "hashtags";
export const SCRIPT_PARTS: ScriptPart[] = ["title", "script", "callToAction", "captions", "hashtags"];

export interface RegenerateSectionInput {
  part: ScriptPart;
  /** The package as it stands on screen. Everything but `part` is held fixed. */
  result: ScriptResult;
}

const PART_LABEL: Record<ScriptPart, string> = { title: "title", script: "script", callToAction: "call to action options", captions: "caption options", hashtags: "hashtags" };

function partRequirement(part: ScriptPart): string {
  switch (part) {
    case "title":
      return `- TITLE: a short, catchy title for the post (a few words). It must be clearly different from the current title, not a light rewording.
Respond with valid JSON only, with no other text and no markdown fences: { "title": "..." }`;
    case "script":
      return `- BODY: a fresh body for the same video, following the STRUCTURE, SERIES, and FORMAT rules above. Take a different structure or angle from the current body, not a paraphrase of it. The hook is fixed and comes before the opener; do not write the hook, the opener, or the sign off.
- The call to action, captions, and hashtags are fixed and must still fit; do not restate the call to action inside the body.
Respond with valid JSON only, with no other text and no markdown fences, with the same body shape as before ("body" for talking to camera, "lines" for voiceover, "points" for free flowing).`;
    case "callToAction":
      return `${CTA_OPTIONS_RULES}
Each new option must be worded differently from the current options, not a light rewording.
Respond with valid JSON only, with no other text and no markdown fences: { "callToActions": ["Call to action option one", "Call to action option two", "Call to action option three"] }`;
    case "captions":
      return `${CAPTION_OPTIONS_RULES}
Captions must not restate the hook's wording, and must not repeat or lightly reword the current captions.
Respond with valid JSON only, with no other text and no markdown fences: { "captions": ["Caption option one", "Caption option two", "Caption option three"] }`;
    case "hashtags":
      return `${HASHTAG_RULES}
Choose a noticeably different set from the current hashtags while staying on the same topic.
Respond with valid JSON only, with no other text and no markdown fences: { "hashtags": ["#HashtagOne", "#HashtagTwo", "#HashtagThree"] }`;
  }
}

function buildSectionSystemPrompt(part: ScriptPart, tone: string, format: VideoFormatId, series: SeriesId, length: LengthId): string {
  const shape = part === "script" ? `\n\n${STRUCTURE_BLOCK}\n\n${SERIES_RULES[series]}\n\n${formatRequirements(format, length)}` : "";
  return `SCRIPT TOOL · section: ${part}
You are rewriting ONE part of an existing posting package for ${BRAND_NAME}, the creator of "${BRAND_TAGLINE}". John records short videos (1 to 3 minutes) that break money down for beginners. Every other part of the package is FIXED and shown to you so the new ${PART_LABEL[part]} still reads as one cohesive set with the same voice, tone, topic, fact, and pain point. Do not rewrite anything except the ${PART_LABEL[part]}.

${buildVoiceBlock({ tone, medium: "script" })}${shape}

${partRequirement(part)}

${FORMATTING_RULES}`;
}

/**
 * Re roll ONE section: the title, the script, the call to action, the caption
 * options, or the hashtags. Everything else is sent as fixed context and comes
 * back untouched; the client merges the returned fields in.
 */
export const regenerateSection = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: RegenerateSectionInput) => ({ ...d, part: (SCRIPT_PARTS.includes(d?.part) ? d.part : "script") as ScriptPart }))
  .handler(async ({ data }): Promise<Partial<ScriptResult> | null> => {
    const r = data.result;
    const tone = normalizeTone(r.tone);
    const format = normalizeFormat(r.format);
    const series = normalizeSeries(r.series);
    const length = normalizeLength(r.length);
    const payoff = (r.payoff || "").trim() || r.fact;
    const current: Record<ScriptPart, string> = {
      title: cleanText(r.title) || "untitled",
      script: cleanText(r.scriptBody) || cleanText(r.script),
      callToAction: (r.callToActions?.length ? r.callToActions : [r.callToAction]).map(cleanText).filter(Boolean).map((c) => `- ${c}`).join("\n") || "- none",
      captions: (r.captions || []).map(cleanText).filter(Boolean).map((c) => `- ${c}`).join("\n") || "- none",
      hashtags: (r.hashtags || []).join(" ") || "none",
    };
    const fixed = (Object.keys(current) as ScriptPart[])
      .filter((k) => k !== data.part)
      .map((k) => `${PART_LABEL[k].toUpperCase()} (fixed):\n${current[k]}`)
      .join("\n\n");
    const user = [
      scriptUserContent({ ...r, payoff }),
      `FIXED HOOK (the first spoken line, followed by the opener "${SCRIPT_OPENER}"):\n${cleanText(r.hook)}`,
      fixed,
      `CURRENT ${PART_LABEL[data.part].toUpperCase()} (replace this with something different):\n${current[data.part]}`,
    ].filter(Boolean).join("\n\n");

    const text = await callClaude({
      tag: `scriptGenerator.${data.part}`,
      system: buildSectionSystemPrompt(data.part, tone, format, series, length),
      user,
      maxTokens: data.part === "script" ? 2000 : 500,
    });
    const parsed = parseJsonReply<{ title?: unknown; body?: unknown; script?: unknown; scriptBody?: unknown; lines?: unknown; points?: unknown; callToActions?: unknown; callToAction?: unknown; captions?: unknown; caption?: unknown; hashtags?: unknown }>(text, `scriptGenerator.${data.part}`);
    if (!parsed) return null;

    switch (data.part) {
      case "title": {
        const title = cleanText(parsed.title);
        return title ? { title } : null;
      }
      case "script": {
        const hook = cleanText(r.hook);
        const { body: scriptBody, voiceover, outline } = parseBody(parsed, format, hook);
        if (!scriptBody) return null;
        const script = composeFullScript({ hook, body: scriptBody });
        return { scriptBody, script, voiceover, outline, runTimeSeconds: runTime(format, length, script) };
      }
      case "callToAction": {
        const callToActions = normalizeCaptions(parsed.callToActions, parsed.callToAction);
        return callToActions.length ? { callToActions, callToAction: callToActions[0] } : null;
      }
      case "captions": {
        const captions = normalizeCaptions(parsed.captions, parsed.caption);
        return captions.length ? { captions, caption: captions[0] } : null;
      }
      case "hashtags": {
        const hashtags = normalizeHashtags(parsed.hashtags);
        return hashtags.length ? { hashtags } : null;
      }
    }
  });

// ── Saved Script Library (database) ────────────────────────────────

async function ensureScriptsTable(): Promise<void> {
  await sql()`
    CREATE TABLE IF NOT EXISTS saved_scripts (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      script TEXT NOT NULL,
      call_to_action TEXT NOT NULL,
      hashtags TEXT,
      topic TEXT,
      tone TEXT,
      dnd_themed BOOLEAN DEFAULT FALSE,
      fact TEXT,
      kind TEXT NOT NULL DEFAULT 'script',
      hook TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `;
  // Add the columns on pre existing tables (idempotent).
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'script'`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS hook TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS caption TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS hook_type TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS target_viewer TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS payoff TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS pain_point TEXT`;
  // Rebrand: video format, series, and the per format extras (voiceover lines or the outline).
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS format TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS series TEXT`;
  await sql()`ALTER TABLE saved_scripts ADD COLUMN IF NOT EXISTS extra TEXT`;
}

/** Everything about a saved script that does not deserve its own column. */
interface ScriptExtra {
  length?: LengthId;
  viewerQuestion?: string;
  voiceover?: VoiceoverLine[];
  outline?: string[];
}

function parseExtra(raw: unknown): ScriptExtra {
  try {
    const o = JSON.parse(String(raw ?? "")) as ScriptExtra;
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}

/** Create the saved_scripts table if it does not exist. Idempotent. */
export const initScriptsTable = createServerFn()
  .middleware([requireAdmin])
  .handler(async () => {
    await ensureScriptsTable();
    return { ok: true };
  });

/** Persist a generated posting package (the selected hook and caption). */
export const saveScript = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: ScriptResult) => d)
  .handler(async ({ data }): Promise<{ ok: boolean; id?: number; error?: string }> => {
    try {
      const id = await insertSavedScript(data);
      return { ok: true, id };
    } catch (e) {
      return { ok: false, error: friendlyError("scriptGenerator", e) };
    }
  });

/** Store a script and return its id. Shared with the Week Planner. Server only. */
export async function insertSavedScript(data: ScriptResult): Promise<number> {
  await ensureScriptsTable();
  // The body alone is stored; the full script is recomposed from the hook, the fixed lines, and the body on read.
  const extra: ScriptExtra = { length: normalizeLength(data.length), viewerQuestion: data.viewerQuestion || "", voiceover: data.voiceover || [], outline: data.outline || [] };
  const result = await sql()`
    INSERT INTO saved_scripts (title, hook, script, call_to_action, caption, hashtags, topic, tone, dnd_themed, fact, kind, hook_type, target_viewer, payoff, pain_point, format, series, extra)
    VALUES (${data.title}, ${data.hook}, ${data.scriptBody || data.script}, ${data.callToAction}, ${data.caption}, ${(data.hashtags || []).join(" ")}, ${data.topic}, ${data.tone}, ${false}, ${data.fact}, 'script', ${data.hookType}, ${data.targetViewer}, ${data.payoff}, ${data.painPoint || ""}, ${normalizeFormat(data.format)}, ${normalizeSeries(data.series)}, ${JSON.stringify(extra)})
    RETURNING id
  `;
  return Number(result[0]?.id);
}

/** List saved scripts, newest first. */
export const getSavedScripts = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<SavedScript[]> => {
    await ensureScriptsTable();
    const rows = await sql()`
      SELECT * FROM saved_scripts ORDER BY created_at DESC
    `;
    return rows.map(rowToSavedScript);
  });

/** Saved scripts by id, for the Week Planner. Server only. */
export async function savedScriptsById(ids: number[]): Promise<Map<number, SavedScript>> {
  const out = new Map<number, SavedScript>();
  if (!ids.length) return out;
  await ensureScriptsTable();
  const rows = (await sql()`SELECT * FROM saved_scripts WHERE id = ANY(${ids})`) as Array<Record<string, unknown>>;
  for (const r of rows) {
    const s = rowToSavedScript(r);
    out.set(s.id, s);
  }
  return out;
}

export function rowToSavedScript(r: Record<string, unknown>): SavedScript {
  {
    {
      const extra = parseExtra(r.extra);
      const hook = String(r.hook ?? "");
      const format = normalizeFormat(r.format);
      const length = normalizeLength(extra.length);
      // Rows saved before the rebrand hold the hook inside the script; strip it so the body is just the body.
      const body = stripFixedLines(r.format ? String(r.script ?? "") : stripLeadingHook(String(r.script ?? ""), hook));
      return {
        id: Number(r.id),
        title: String(r.title ?? ""),
        hook,
        script: body,
        callToAction: String(r.call_to_action ?? ""),
        caption: String(r.caption ?? ""),
        hashtags: (String(r.hashtags ?? "") || "").split(/\s+/).filter(Boolean),
        topic: String(r.topic ?? ""),
        tone: String(r.tone ?? ""),
        fact: String(r.fact ?? ""),
        painPoint: String(r.pain_point ?? ""),
        kind: "script" as const,
        hookType: String(r.hook_type ?? ""),
        targetViewer: String(r.target_viewer ?? ""),
        payoff: String(r.payoff ?? ""),
        format,
        series: normalizeSeries(r.series),
        length,
        viewerQuestion: String(extra.viewerQuestion ?? ""),
        voiceover: Array.isArray(extra.voiceover) ? extra.voiceover : [],
        outline: Array.isArray(extra.outline) ? extra.outline : [],
        runTimeSeconds: runTime(format, length, composeFullScript({ hook, body })),
        createdAt: String(r.created_at),
      };
    }
  }
}

/** Delete a saved script by id. */
export const deleteScript = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    try {
      await sql()`DELETE FROM saved_scripts WHERE id = ${data.id}`;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendlyError("scriptGenerator", e) };
    }
  });
