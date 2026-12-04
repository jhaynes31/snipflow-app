import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { requireAdmin } from "~/server/auth";
import { friendlyError } from "~/server/publicError";
import { cleanText, normalizeTone } from "./contentVoice";
import { buildTopicGroups, painPointsFor, pillarFor } from "./topics";
import { generateScriptCore, insertSavedScript, savedScriptsById, type SavedScript } from "./scriptGenerator";
import { generateCarouselCore, insertSavedCarousel, savedCarouselsById } from "./carouselGenerator";
import { buildEditableDeck } from "~/lib/slideEditor";
import { TOPIC_REPEAT_WINDOW_DAYS } from "~/lib/brand";
import { isPillarId, isSeriesId, normalizeFormat, normalizeLength, normalizeSeries, type LengthId, type PillarId, type SeriesId, type VideoFormatId } from "~/lib/scriptFormats";
import { addDays, buildHistory, chooseCandidate, chooseSeries, dayNumber, defaultLength, isYmd, normalizeStatus, planWeekSlots, weekStartOf, type PlanCandidate, type PlanKind, type PlanStatus } from "~/lib/weekPlan";

/**
 * The Week Planner's storage and actions. A plan item is one piece of
 * content on one day: what it is about and how it is made. Scripts and
 * carousels are written one item at a time with the same AI calls the
 * Content tools use, saved into the same libraries, and linked back here.
 */

export interface PlanItem {
  id: number;
  weekStart: string;
  day: number;
  slot: number;
  kind: PlanKind;
  format?: VideoFormatId;
  series: SeriesId;
  length: LengthId;
  tone: string;
  pillar: PillarId;
  topic: string;
  fact: string;
  painPoint: string;
  viewerQuestion: string;
  status: PlanStatus;
  scriptId: number | null;
  carouselId: number | null;
  /** The written script, when there is one. */
  script?: SavedScript;
  /** The made carousel, when there is one. */
  carousel?: { id: number; title: string; caption: string; callToAction: string; hashtags: string[]; slideCount: number };
}

export interface WeekPlan {
  weekStart: string;
  items: PlanItem[];
  /** Plain words about the topic bank's reach, shown once above the grid. */
  note: string;
}

async function ensurePlanTable(): Promise<void> {
  await sql()`
    CREATE TABLE IF NOT EXISTS plan_items (
      id SERIAL PRIMARY KEY,
      week_start TEXT NOT NULL,
      day INTEGER NOT NULL,
      slot INTEGER NOT NULL,
      kind TEXT NOT NULL,
      format TEXT,
      series TEXT NOT NULL,
      length TEXT,
      tone TEXT NOT NULL,
      pillar TEXT NOT NULL,
      topic TEXT NOT NULL,
      fact TEXT NOT NULL,
      pain_point TEXT NOT NULL DEFAULT '',
      viewer_question TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'planned',
      script_id INTEGER,
      carousel_id INTEGER,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `;
  await sql()`CREATE INDEX IF NOT EXISTS plan_items_week ON plan_items (week_start, day, slot)`;
}

function rowToItem(r: Record<string, unknown>): PlanItem {
  const kind: PlanKind = r.kind === "carousel" ? "carousel" : "video";
  const format = kind === "video" ? normalizeFormat(r.format) : undefined;
  return {
    id: Number(r.id),
    weekStart: String(r.week_start),
    day: Number(r.day),
    slot: Number(r.slot),
    kind,
    format,
    series: normalizeSeries(r.series),
    length: normalizeLength(r.length),
    tone: String(r.tone ?? ""),
    pillar: isPillarId(r.pillar) ? r.pillar : pillarFor(String(r.topic ?? "")),
    topic: String(r.topic ?? ""),
    fact: String(r.fact ?? ""),
    painPoint: String(r.pain_point ?? ""),
    viewerQuestion: String(r.viewer_question ?? ""),
    status: normalizeStatus(r.status),
    scriptId: r.script_id == null ? null : Number(r.script_id),
    carouselId: r.carousel_id == null ? null : Number(r.carousel_id),
  };
}

async function loadWeek(weekStart: string): Promise<PlanItem[]> {
  const rows = (await sql()`SELECT * FROM plan_items WHERE week_start = ${weekStart} ORDER BY day, slot, id`) as Array<Record<string, unknown>>;
  const items = rows.map(rowToItem);
  const scripts = await savedScriptsById(items.map((i) => i.scriptId).filter((x): x is number => x != null));
  const carousels = await savedCarouselsById(items.map((i) => i.carouselId).filter((x): x is number => x != null));
  for (const i of items) {
    if (i.scriptId != null) i.script = scripts.get(i.scriptId);
    if (i.carouselId != null) i.carousel = carousels.get(i.carouselId);
  }
  return items;
}

async function loadItem(id: number): Promise<PlanItem | null> {
  const rows = (await sql()`SELECT * FROM plan_items WHERE id = ${id}`) as Array<Record<string, unknown>>;
  if (!rows.length) return null;
  const item = rowToItem(rows[0]);
  if (item.scriptId != null) item.script = (await savedScriptsById([item.scriptId])).get(item.scriptId);
  if (item.carouselId != null) item.carousel = (await savedCarouselsById([item.carouselId])).get(item.carouselId);
  return item;
}

/** Everything made in the last 90 days, by topic and fact, from plans and the two libraries. */
async function loadHistory(weekStart: string, exceptWeek?: string) {
  const since = addDays(weekStart, -TOPIC_REPEAT_WINDOW_DAYS - 7);
  const rows: Array<{ topic: string; fact: string; dayNumber: number }> = [];
  const plan = (await sql()`SELECT topic, fact, week_start, day FROM plan_items WHERE week_start >= ${since}`) as Array<Record<string, unknown>>;
  for (const r of plan) {
    if (exceptWeek && String(r.week_start) === exceptWeek) continue;
    rows.push({ topic: String(r.topic), fact: String(r.fact), dayNumber: dayNumber(String(r.week_start)) + Number(r.day) });
  }
  for (const table of ["saved_scripts", "saved_carousels"] as const) {
    try {
      const made = (table === "saved_scripts"
        ? await sql()`SELECT topic, fact, created_at FROM saved_scripts WHERE created_at >= NOW() - INTERVAL '100 days'`
        : await sql()`SELECT topic, fact, created_at FROM saved_carousels WHERE created_at >= NOW() - INTERVAL '100 days'`) as Array<Record<string, unknown>>;
      for (const r of made) rows.push({ topic: String(r.topic ?? ""), fact: String(r.fact ?? ""), dayNumber: Math.floor(new Date(String(r.created_at)).getTime() / 86400000) });
    } catch {
      /* a library that does not exist yet has nothing to remember */
    }
  }
  return buildHistory(rows);
}

function candidates(): PlanCandidate[] {
  return buildTopicGroups().flatMap((g) => g.facts.map((fact) => ({ topic: g.topic, pillar: g.pillar, fact })));
}

const randomPainPoint = (topic: string) => {
  const list = painPointsFor(topic);
  return list.length ? list[Math.floor(Math.random() * list.length)] : "";
};

function bankNote(itemCount: number): string {
  const groups = buildTopicGroups();
  const pairs = groups.reduce((n, g) => n + g.facts.length, 0);
  return `The topic bank holds ${groups.length} topics and ${pairs} topic and fact pairs. A week uses ${itemCount}, so topics come back during the week with a different fact and series; no topic repeats on the same day, and the same topic and fact pair is not reused within ${TOPIC_REPEAT_WINDOW_DAYS} days while fresh pairs remain.`;
}

const normalizeWeek = (v: unknown): string => (isYmd(v) ? weekStartOf(v) : weekStartOf(new Date().toISOString().slice(0, 10)));

/** The plan for one week, with its scripts and carousels attached. */
export const getWeekPlan = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .validator((d: { weekStart?: string }) => ({ weekStart: normalizeWeek(d?.weekStart) }))
  .handler(async ({ data }): Promise<WeekPlan> => {
    await ensurePlanTable();
    const items = await loadWeek(data.weekStart);
    return { weekStart: data.weekStart, items, note: bankNote(items.length || 84) };
  });

/** Lay out a whole week. Replaces whatever the week already holds (the page asks first). */
export const planWeek = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { weekStart?: string; tone?: string; carouselsPerDay?: number }) => ({
    weekStart: normalizeWeek(d?.weekStart),
    tone: normalizeTone(d?.tone),
    carouselsPerDay: Number(d?.carouselsPerDay) === 1 ? 1 : 2,
  }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; plan?: WeekPlan }> => {
    try {
      await ensurePlanTable();
      const history = await loadHistory(data.weekStart, data.weekStart);
      const slots = planWeekSlots({ candidates: candidates(), history, weekStartDay: dayNumber(data.weekStart), carouselsPerDay: data.carouselsPerDay });
      await sql()`DELETE FROM plan_items WHERE week_start = ${data.weekStart}`;
      for (const s of slots) {
        await sql()`
          INSERT INTO plan_items (week_start, day, slot, kind, format, series, length, tone, pillar, topic, fact, pain_point)
          VALUES (${data.weekStart}, ${s.day}, ${s.slot}, ${s.kind}, ${s.format ?? null}, ${s.series}, ${s.length}, ${data.tone}, ${s.pillar}, ${s.topic}, ${s.fact}, ${randomPainPoint(s.topic)})
        `;
      }
      const items = await loadWeek(data.weekStart);
      return { ok: true, plan: { weekStart: data.weekStart, items, note: bankNote(items.length) } };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

export interface PlanItemPatch {
  format?: string;
  series?: string;
  length?: string;
  tone?: string;
  status?: string;
  topic?: string;
  fact?: string;
  painPoint?: string;
  viewerQuestion?: string;
}

/** Change one item's settings. A new topic or fact drops the old script, which no longer matches. */
export const updatePlanItem = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number; patch: PlanItemPatch }) => ({ id: Number(d?.id), patch: (d?.patch ?? {}) as PlanItemPatch }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; item?: PlanItem }> => {
    try {
      const cur = await loadItem(data.id);
      if (!cur) return { ok: false, error: "That item is gone." };
      const p = data.patch;
      const topic = p.topic != null ? cleanText(p.topic).slice(0, 120) || cur.topic : cur.topic;
      const fact = p.fact != null ? cleanText(p.fact).slice(0, 600) || cur.fact : cur.fact;
      const format = cur.kind === "video" ? normalizeFormat(p.format ?? cur.format) : null;
      const series = isSeriesId(p.series) ? p.series : cur.series;
      const length = normalizeLength(p.length ?? cur.length);
      const tone = p.tone != null ? normalizeTone(p.tone) : cur.tone;
      const status = p.status != null ? normalizeStatus(p.status) : cur.status;
      const painPoint = p.painPoint != null ? cleanText(p.painPoint).slice(0, 300) : cur.painPoint;
      const viewerQuestion = p.viewerQuestion != null ? cleanText(p.viewerQuestion).slice(0, 600) : cur.viewerQuestion;
      const contentChanged = topic !== cur.topic || fact !== cur.fact;
      const pillar = topic !== cur.topic ? pillarFor(topic) : cur.pillar;
      await sql()`
        UPDATE plan_items SET topic = ${topic}, fact = ${fact}, pillar = ${pillar}, format = ${format}, series = ${series}, length = ${length}, tone = ${tone}, status = ${status},
          pain_point = ${painPoint}, viewer_question = ${viewerQuestion},
          script_id = ${contentChanged ? null : cur.scriptId}, carousel_id = ${contentChanged ? null : cur.carouselId}, updated_at = NOW()
        WHERE id = ${data.id}
      `;
      const item = await loadItem(data.id);
      return { ok: true, item: item ?? undefined };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

/** Trade an item's topic for a fresh one that fits the rest of the week. */
export const swapPlanItem = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; item?: PlanItem }> => {
    try {
      const cur = await loadItem(data.id);
      if (!cur) return { ok: false, error: "That item is gone." };
      const week = (await loadWeek(cur.weekStart)).filter((i) => i.id !== cur.id);
      const history = await loadHistory(cur.weekStart, cur.weekStart);
      const state = { slots: week.map((i) => ({ day: i.day, slot: i.slot, kind: i.kind, format: i.format, series: i.series, length: i.length, topic: i.topic, pillar: i.pillar, fact: i.fact })), seriesCount: new Map<SeriesId, number>() };
      for (const i of week) state.seriesCount.set(i.series, (state.seriesCount.get(i.series) ?? 0) + 1);
      const pick = chooseCandidate({ candidates: candidates(), history, weekStartDay: dayNumber(cur.weekStart), day: cur.day, totalSlots: week.length + 1, excludeTopics: [cur.topic] }, state);
      if (!pick) return { ok: false, error: "No other topic fits this day right now." };
      const series = cur.series === "ask_john" ? cur.series : chooseSeries(pick.topic, pick.pillar, state);
      await sql()`
        UPDATE plan_items SET topic = ${pick.topic}, fact = ${pick.fact}, pillar = ${pick.pillar}, series = ${series}, pain_point = ${randomPainPoint(pick.topic)},
          script_id = NULL, carousel_id = NULL, status = 'planned', updated_at = NOW()
        WHERE id = ${data.id}
      `;
      const item = await loadItem(data.id);
      return { ok: true, item: item ?? undefined };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

export const deletePlanItem = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    try {
      await sql()`DELETE FROM plan_items WHERE id = ${data.id}`;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

/** Write (or rewrite) the script for one video item and save it to the script library. */
export const writePlanScript = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; item?: PlanItem }> => {
    try {
      const cur = await loadItem(data.id);
      if (!cur) return { ok: false, error: "That item is gone." };
      if (cur.kind !== "video") return { ok: false, error: "That item is a carousel." };
      if (cur.series === "ask_john" && !cur.viewerQuestion) return { ok: false, error: "Ask John needs the viewer's question first. Open the item and type it in." };
      const result = await generateScriptCore({
        topic: cur.topic,
        fact: cur.fact,
        painPoint: cur.painPoint,
        tone: cur.tone,
        hookType: "mix",
        targetViewer: "",
        payoff: "",
        format: cur.format ?? "talking",
        series: cur.series,
        length: cur.length,
        viewerQuestion: cur.viewerQuestion,
      });
      if (!result) return { ok: false, error: "The AI service did not return a script. Please try again." };
      const id = await insertSavedScript(result);
      if (cur.scriptId != null) await sql()`DELETE FROM saved_scripts WHERE id = ${cur.scriptId}`;
      await sql()`UPDATE plan_items SET script_id = ${id}, updated_at = NOW() WHERE id = ${data.id}`;
      const item = await loadItem(data.id);
      return { ok: true, item: item ?? undefined };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

/** Make (or remake) the carousel for one carousel item and save it to the carousel library. */
export const makePlanCarousel = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { id: number }) => ({ id: Number(d?.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; item?: PlanItem }> => {
    try {
      const cur = await loadItem(data.id);
      if (!cur) return { ok: false, error: "That item is gone." };
      if (cur.kind !== "carousel") return { ok: false, error: "That item is a video." };
      const result = await generateCarouselCore({ topic: cur.topic, fact: cur.fact, painPoint: cur.painPoint, tone: cur.tone, series: cur.series });
      if (!result) return { ok: false, error: "The AI service did not return a carousel. Please try again." };
      const deck = buildEditableDeck({ ...result, callToAction: "", ctaHeading: "" }, "end");
      const id = await insertSavedCarousel({ ...result, callToAction: "", deck });
      if (cur.carouselId != null) await sql()`DELETE FROM saved_carousels WHERE id = ${cur.carouselId}`;
      await sql()`UPDATE plan_items SET carousel_id = ${id}, updated_at = NOW() WHERE id = ${data.id}`;
      const item = await loadItem(data.id);
      return { ok: true, item: item ?? undefined };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });

/** Add one item by hand to a day (an Ask John video, an extra carousel). */
export const addPlanItem = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((d: { weekStart?: string; day: number; kind?: string; topic?: string; tone?: string }) => ({
    weekStart: normalizeWeek(d?.weekStart),
    day: Math.min(6, Math.max(0, Number(d?.day) || 0)),
    kind: (d?.kind === "carousel" ? "carousel" : "video") as PlanKind,
    topic: cleanText(d?.topic).slice(0, 120),
    tone: normalizeTone(d?.tone),
  }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; item?: PlanItem }> => {
    try {
      await ensurePlanTable();
      const week = await loadWeek(data.weekStart);
      const history = await loadHistory(data.weekStart, data.weekStart);
      const state = { slots: week.map((i) => ({ day: i.day, slot: i.slot, kind: i.kind, format: i.format, series: i.series, length: i.length, topic: i.topic, pillar: i.pillar, fact: i.fact })), seriesCount: new Map<SeriesId, number>() };
      let topic = data.topic;
      let fact = "";
      let pillar: PillarId = "everyday";
      const known = buildTopicGroups().find((g) => g.topic.toLowerCase() === topic.toLowerCase());
      if (known) {
        topic = known.topic;
        pillar = known.pillar;
        fact = known.facts[Math.floor(Math.random() * known.facts.length)];
      } else if (!topic) {
        const pick = chooseCandidate({ candidates: candidates(), history, weekStartDay: dayNumber(data.weekStart), day: data.day, totalSlots: week.length + 1 }, state);
        if (!pick) return { ok: false, error: "No topic fits this day right now." };
        topic = pick.topic;
        fact = pick.fact;
        pillar = pick.pillar;
      } else {
        pillar = pillarFor(topic);
      }
      const format = data.kind === "video" ? "talking" : null;
      const slot = (week.filter((i) => i.day === data.day).reduce((m, i) => Math.max(m, i.slot), -1) ?? -1) + 1;
      const rows = (await sql()`
        INSERT INTO plan_items (week_start, day, slot, kind, format, series, length, tone, pillar, topic, fact, pain_point)
        VALUES (${data.weekStart}, ${data.day}, ${slot}, ${data.kind}, ${format}, ${chooseSeries(topic, pillar, state)}, ${defaultLength(format ?? undefined)}, ${data.tone}, ${pillar}, ${topic}, ${fact}, ${randomPainPoint(topic)})
        RETURNING id
      `) as Array<Record<string, unknown>>;
      const item = await loadItem(Number(rows[0]?.id));
      return { ok: true, item: item ?? undefined };
    } catch (e) {
      return { ok: false, error: friendlyError("planner", e) };
    }
  });
