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
import { SERIES_RULES, normalizeSeries, type SeriesId } from "~/lib/scriptFormats";
import { BRAND_HANDLE } from "~/lib/brand";

import { parseSavedDeck, serializeDeck, type EditableSlide } from "~/lib/slideEditor";
import { friendlyError } from "~/server/publicError";

export type { EditableSlide, SlideElement, SlideKind, ElementRole } from "~/lib/slideEditor";
// Topic rolling lives in ./topics; keep the old names importable.
export { getRandomTopics as getRandomCarouselTopics, type TopicPick } from "./topics";

// ── Types ──────────────────────────────────────────────────────────

export interface CarouselInput {
  topic: string;
  fact: string;
  painPoint: string;
  tone: string;
  /** Which series this carousel belongs to; sets the order of the slides. */
  series?: SeriesId;
}

export interface CarouselSlide {
  heading: string;
  body: string;
}

export interface CarouselResult {
  topic: string;
  fact: string;
  painPoint: string;
  tone: string;
  series: SeriesId;
  title: string;
  /** Selected caption (defaults to captions[0]). */
  caption: string;
  /** 2 to 3 caption options. */
  captions: string[];
  /** The chosen call to action line, or "" when John leaves it out. */
  callToAction: string;
  /** 2 to 3 call to action options (the bodies of ctaSlides). */
  callToActions: string[];
  /** One call to action slide per option: a short inviting heading plus the line. */
  ctaSlides: CarouselSlide[];
  hashtags: string[];
  slides: CarouselSlide[];
}

export interface SavedCarousel {
  id: number;
  title: string;
  caption: string;
  callToAction: string;
  hashtags: string[];
  topic: string;
  tone: string;
  series: SeriesId;
  fact: string;
  painPoint: string;
  slides: EditableSlide[];
  createdAt: string;
}

/** Data saved for a carousel: the original AI result plus the edited deck. */
export interface SaveCarouselInput extends CarouselResult {
  deck: EditableSlide[];
}

// ── Prompt ─────────────────────────────────────────────────────────

function buildCarouselSystemPrompt(tone: string, series: SeriesId): string {
  return `You are writing a square slideshow post (a carousel) for ${BRAND_NAME}, the creator of "${BRAND_TAGLINE}". Every slide, the caption, and the hashtags are written by the character described below, and slide text is what a viewer actually reads on a phone screen. The slides carry John's name and the handle ${BRAND_HANDLE} in the corner, and the deck always ends with a Follow for more slide, so you never write those.

${buildVoiceBlock({ tone, medium: "carousel" })}

Create a money carousel for the given topic, using the supporting fact as the talking point and the pain point as the viewer's situation to speak to. One idea per carousel.

${SERIES_RULES[series].replace("Body order:", "Slide order:")}

REQUIREMENTS:
- Provide a short, catchy cover title for the carousel (a few words).
- Provide 4 to 6 content slides. Each slide has a heading of at most 8 words and a short, scannable body line of roughly 10 to 25 words. Slide text must read cleanly on a phone at a glance: one idea per slide, plain words, every money term explained the first time it appears.
- The first content slide names the pain point so the viewer feels seen, the middle slides teach the one idea in the series order above, and the last content slide gives the viewer one concrete thing to do this week.
- The content slides must NOT contain the call to action or any follow me line; the deck's final slide carries those, so the content has to stand on its own.

${CTA_OPTIONS_RULES}
For the carousel, deliver those three options as CALL TO ACTION SLIDES in a "ctaSlides" array, in the same order: each has a heading of at most 6 words that invites the viewer (a warm question or nudge, not a command) and the option's line as the body. Each slide must read cleanly on a phone.

${CAPTION_OPTIONS_RULES}
Captions preview the carousel and invite the viewer to swipe; they must not simply repeat the cover title.

${HASHTAG_RULES}

${VARIETY_RULES} Keep each carousel distinct in structure and wording.

${FORMATTING_RULES}

Respond with valid JSON only, with no other text and no markdown fences. Use exactly this shape:
{ "title": "Catchy title here", "captions": ["Caption option one", "Caption option two", "Caption option three"], "ctaSlides": [ { "heading": "Inviting heading", "body": "Call to action option one" }, { "heading": "Inviting heading", "body": "Call to action option two" }, { "heading": "Inviting heading", "body": "Call to action option three" } ], "hashtags": ["#HashtagOne", "#HashtagTwo", "#HashtagThree"], "slides": [ { "heading": "Slide heading", "body": "Short scannable body line" }, { "heading": "Slide heading", "body": "Short scannable body line" } ] }`;
}

// ── Server Functions ───────────────────────────────────────────────

export const generateCarousel = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: CarouselInput) => d)
  .handler(async ({ data }): Promise<CarouselResult | null> => generateCarouselCore(data));

/** The carousel tool's one AI call, also used by the Week Planner. Server only. */
export async function generateCarouselCore(data: CarouselInput): Promise<CarouselResult | null> {
  {
    const tone = normalizeTone(data.tone);
    const series = normalizeSeries(data.series);
    const painPoint = cleanText(data.painPoint);
    const text = await callClaude({
      tag: "carouselGenerator",
      system: buildCarouselSystemPrompt(tone, series),
      user: [topicPromptLines({ ...data, painPoint })].join("\n\n"),
      maxTokens: 2048,
    });
    const parsed = parseJsonReply<{
      title?: unknown;
      caption?: unknown;
      captions?: unknown;
      callToAction?: unknown;
      callToActions?: unknown;
      ctaSlides?: Array<{ heading?: unknown; body?: unknown }>;
      hashtags?: unknown;
      slides?: Array<{ heading?: unknown; body?: unknown }>;
    }>(text, "carouselGenerator");
    if (!parsed) return null;

    // The call to action options arrive as slides; older replies carry a
    // single line or a bare list, which become slides with the classic heading.
    let ctaSlides: CarouselSlide[] = Array.isArray(parsed.ctaSlides)
      ? parsed.ctaSlides.map((s) => ({ heading: cleanText(s?.heading), body: cleanText(s?.body) })).filter((s) => s.body)
      : [];
    if (ctaSlides.length === 0) {
      ctaSlides = normalizeCaptions(parsed.callToActions, parsed.callToAction).map((body) => ({ heading: "", body }));
    }
    const seen = new Set<string>();
    ctaSlides = ctaSlides.filter((s) => (seen.has(s.body.toLowerCase()) ? false : (seen.add(s.body.toLowerCase()), true))).slice(0, 3);
    const callToActions = ctaSlides.map((s) => s.body);

    const slides: CarouselSlide[] = Array.isArray(parsed.slides)
      ? parsed.slides
          .map((s) => ({
            heading: cleanText(s?.heading),
            body: cleanText(s?.body),
          }))
          .filter((s) => s.heading || s.body)
          .slice(0, 6)
      : [];
    const captions = normalizeCaptions(parsed.captions, parsed.caption);

    return {
      topic: data.topic,
      fact: data.fact,
      painPoint,
      tone,
      series,
      title: cleanText(parsed.title),
      caption: captions[0] ?? "",
      captions,
      callToAction: callToActions[0] ?? "",
      callToActions,
      ctaSlides,
      hashtags: normalizeHashtags(parsed.hashtags),
      slides,
    };
  }
}

// ── Saved Carousel Library (database) ──────────────────────────────

async function ensureCarouselsTable(): Promise<void> {
  await sql()`
    CREATE TABLE IF NOT EXISTS saved_carousels (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL,
      call_to_action TEXT NOT NULL,
      hashtags TEXT,
      topic TEXT,
      tone TEXT,
      dnd_themed BOOLEAN DEFAULT FALSE,
      fact TEXT,
      slides TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `;
  await sql()`ALTER TABLE saved_carousels ADD COLUMN IF NOT EXISTS pain_point TEXT`;
  await sql()`ALTER TABLE saved_carousels ADD COLUMN IF NOT EXISTS series TEXT`;
}

/** Create the saved_carousels table if it does not exist. Idempotent. */
export const initCarouselsTable = createServerFn()
  .middleware([requireAdmin])
  .handler(async () => {
    await ensureCarouselsTable();
    return { ok: true };
  });

/** Persist a generated carousel. Mirrors saveScript. */
export const saveCarousel = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: SaveCarouselInput) => d)
  .handler(async ({ data }): Promise<{ ok: boolean; id?: number; error?: string }> => {
    try {
      const id = await insertSavedCarousel(data);
      return { ok: true, id };
    } catch (e) {
      return { ok: false, error: friendlyError("carouselGenerator", e) };
    }
  });

/** Store a carousel and return its id. Shared with the Week Planner. Server only. */
export async function insertSavedCarousel(data: SaveCarouselInput): Promise<number> {
  await ensureCarouselsTable();
  const result = await sql()`
    INSERT INTO saved_carousels (title, caption, call_to_action, hashtags, topic, tone, dnd_themed, fact, slides, pain_point, series)
    VALUES (${data.title}, ${data.caption}, ${data.callToAction}, ${(data.hashtags || []).join(" ")}, ${data.topic}, ${data.tone}, ${false}, ${data.fact}, ${serializeDeck(data.deck)}, ${data.painPoint || ""}, ${normalizeSeries(data.series)})
    RETURNING id
  `;
  return Number(result[0]?.id);
}

/** Saved carousels by id, as the planner shows them. Server only. */
export async function savedCarouselsById(ids: number[]): Promise<Map<number, { id: number; title: string; caption: string; callToAction: string; hashtags: string[]; slideCount: number }>> {
  const out = new Map<number, { id: number; title: string; caption: string; callToAction: string; hashtags: string[]; slideCount: number }>();
  if (!ids.length) return out;
  await ensureCarouselsTable();
  const rows = (await sql()`SELECT id, title, caption, call_to_action, hashtags, slides FROM saved_carousels WHERE id = ANY(${ids})`) as Array<Record<string, unknown>>;
  for (const r of rows) {
    let slideCount = 0;
    try {
      const deck = JSON.parse(String(r.slides ?? "[]"));
      slideCount = Array.isArray(deck) ? deck.length : 0;
    } catch {
      slideCount = 0;
    }
    out.set(Number(r.id), { id: Number(r.id), title: String(r.title ?? ""), caption: String(r.caption ?? ""), callToAction: String(r.call_to_action ?? ""), hashtags: String(r.hashtags ?? "").split(/\s+/).filter(Boolean), slideCount });
  }
  return out;
}

/** List saved carousels, newest first. */
export const getSavedCarousels = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<SavedCarousel[]> => {
    await ensureCarouselsTable();
    const rows = await sql()`
      SELECT * FROM saved_carousels ORDER BY created_at DESC
    `;
    return rows.map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      title: String(r.title ?? ""),
      caption: String(r.caption ?? ""),
      callToAction: String(r.call_to_action ?? ""),
      hashtags: (String(r.hashtags ?? "") || "").split(/\s+/).filter(Boolean),
      topic: String(r.topic ?? ""),
      tone: String(r.tone ?? ""),
      series: normalizeSeries(r.series),
      fact: String(r.fact ?? ""),
      painPoint: String(r.pain_point ?? ""),
      slides: parseSavedDeck(r.slides, {
        title: String(r.title ?? ""),
        fact: String(r.fact ?? ""),
        callToAction: String(r.call_to_action ?? ""),
      }),
      createdAt: String(r.created_at),
    }));
  });

/** Update the editable slides of a saved carousel (used by inline editing). */
export const updateCarouselSlides = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number; slides: EditableSlide[] }) => d)
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    try {
      await ensureCarouselsTable();
      await sql()`UPDATE saved_carousels SET slides = ${serializeDeck(data.slides)} WHERE id = ${data.id}`;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendlyError("carouselGenerator", e) };
    }
  });

/** Delete a saved carousel by id. */
export const deleteCarousel = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    try {
      await sql()`DELETE FROM saved_carousels WHERE id = ${data.id}`;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendlyError("carouselGenerator", e) };
    }
  });
