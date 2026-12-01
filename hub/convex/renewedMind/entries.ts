import { ConvexError, v } from "convex/values";
import type { Id } from "../_generated/dataModel";
import { mutation, query } from "../_generated/server";
import { cleanText, optionalText, requireMe, requireOwned } from "../lib";
import { visibilityValidator } from "../privacy";
import { dayKey } from "../tend/patterns";
import { noticedMatchesLine, pickForToday, type EvidenceSource } from "./pure";
import { entryLine } from "../reCentered/noticedPure";

/**
 * Renewed Mind: beliefs (an old line and a truer one), captures (a thought
 * taken captive in the moment), rehearsals (one line a day, with "felt true
 * today"), and evidence (lived moments that proved a new line). Every row is
 * the person's own and private; a belief can be shared on purpose.
 */

const feltTrue = v.union(v.literal("notYet"), v.literal("aLittle"), v.literal("mostly"));
const check = v.union(v.literal("yes"), v.literal("partly"), v.literal("no"));
const arena = v.union(v.literal("marriage"), v.literal("outside"), v.literal("friends"), v.literal("work"), v.literal("faith"), v.literal("alone"));

// Beliefs

export const beliefs = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    const rows = await ctx.db.query("rmBeliefs").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).collect();
    return rows.sort((a, b) => Number(Boolean(a.retiredAt)) - Number(Boolean(b.retiredAt)) || b.createdAt - a.createdAt);
  },
});

export const addBelief = mutation({
  args: { oldLine: v.string(), origin: v.optional(v.string()), newLine: v.string(), verse: v.optional(v.string()), verseText: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    return await ctx.db.insert("rmBeliefs", {
      ownerId: me.profile._id,
      visibility: "private",
      oldLine: cleanText(args.oldLine, 200, "The old line"),
      origin: optionalText(args.origin, 400, "Where it came from"),
      newLine: cleanText(args.newLine, 300, "The truer line"),
      verse: optionalText(args.verse, 80, "The reference"),
      verseText: optionalText(args.verseText, 600, "The verse"),
      createdAt: Date.now(),
    });
  },
});

export const updateBelief = mutation({
  args: { id: v.id("rmBeliefs"), oldLine: v.optional(v.string()), origin: v.optional(v.string()), newLine: v.optional(v.string()), verse: v.optional(v.string()), verseText: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmBeliefs", args.id);
    await ctx.db.patch(row._id, {
      ...(args.oldLine !== undefined ? { oldLine: cleanText(args.oldLine, 200, "The old line") } : {}),
      ...(args.origin !== undefined ? { origin: optionalText(args.origin, 400, "Where it came from") } : {}),
      ...(args.newLine !== undefined ? { newLine: cleanText(args.newLine, 300, "The truer line") } : {}),
      ...(args.verse !== undefined ? { verse: optionalText(args.verse, 80, "The reference") } : {}),
      ...(args.verseText !== undefined ? { verseText: optionalText(args.verseText, 600, "The verse") } : {}),
    });
  },
});

/** Retiring keeps the record (and its evidence); it just stops coming back to rehearse. */
export const retireBelief = mutation({
  args: { id: v.id("rmBeliefs"), retired: v.boolean() },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmBeliefs", args.id);
    await ctx.db.patch(row._id, { retiredAt: args.retired ? Date.now() : undefined });
  },
});

export const setBeliefVisibility = mutation({
  args: { id: v.id("rmBeliefs"), visibility: visibilityValidator },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmBeliefs", args.id);
    await ctx.db.patch(row._id, { visibility: args.visibility });
  },
});

export const removeBelief = mutation({
  args: { id: v.id("rmBeliefs") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmBeliefs", args.id);
    for (const t of ["rmRehearsals", "rmEvidence", "rmSteps"] as const) {
      const rows = await ctx.db.query(t).withIndex("by_belief", (q) => q.eq("beliefId", row._id)).collect();
      for (const r of rows) await ctx.db.delete(r._id);
    }
    await ctx.db.delete(row._id);
  },
});

/** The partner's shared lines, if they shared any. Only the truer line travels. */
export const partnersShared = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    if (!me.partner) return [];
    const rows = await ctx.db.query("rmBeliefs").withIndex("by_owner", (q) => q.eq("ownerId", me.partner!._id)).collect();
    return rows.filter((r) => r.visibility === "shared" && !r.retiredAt).map((r) => ({ _id: r._id, newLine: r.newLine, verse: r.verse }));
  },
});

// Today, and rehearsing

export const today = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    const day = dayKey(Date.now(), me.profile.timeZone);
    const all = await ctx.db.query("rmBeliefs").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).collect();
    const active = all.filter((b) => !b.retiredAt);
    const rehearsals = await ctx.db.query("rmRehearsals").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).order("desc").take(400);
    const pick = pickForToday(active, rehearsals, day);
    const doneToday = rehearsals.find((r) => r.day === day) ?? null;
    const lastByBelief: Record<string, { feltTrue: "notYet" | "aLittle" | "mostly"; day: string }> = {};
    for (const r of rehearsals) if (!lastByBelief[r.beliefId]) lastByBelief[r.beliefId] = { feltTrue: r.feltTrue, day: r.day };
    const settings = (me.profile.moduleSettings?.["renewed-mind"] ?? {}) as { rehearseDaily?: unknown };
    return { day, pick, doneToday, active: active.length, lastByBelief, rehearseDaily: settings.rehearseDaily === true };
  },
});

export const rehearse = mutation({
  args: { beliefId: v.id("rmBeliefs"), feltTrue },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const belief = await requireOwned(ctx, me, "rmBeliefs", args.beliefId);
    const day = dayKey(Date.now(), me.profile.timeZone);
    const existing = (await ctx.db.query("rmRehearsals").withIndex("by_belief", (q) => q.eq("beliefId", belief._id)).collect()).find((r) => r.day === day);
    if (existing) {
      await ctx.db.patch(existing._id, { feltTrue: args.feltTrue });
      return existing._id;
    }
    return await ctx.db.insert("rmRehearsals", { ownerId: me.profile._id, visibility: "private", beliefId: belief._id, feltTrue: args.feltTrue, day, createdAt: Date.now() });
  },
});

export const rehearsalsFor = query({
  args: { beliefId: v.id("rmBeliefs") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    await requireOwned(ctx, me, "rmBeliefs", args.beliefId);
    return (await ctx.db.query("rmRehearsals").withIndex("by_belief", (q) => q.eq("beliefId", args.beliefId)).collect()).sort((a, b) => (a.day < b.day ? -1 : 1));
  },
});

// Take It Captive

export const captures = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    return await ctx.db.query("rmCaptures").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).order("desc").take(30);
  },
});

export const capture = mutation({
  args: { thought: v.string(), feeling: v.optional(v.string()), isTrue: check, isKind: check, isNecessary: check, friendSays: v.optional(v.string()), beliefId: v.optional(v.id("rmBeliefs")), beliefIds: v.optional(v.array(v.id("rmBeliefs"))) },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const ids = [...new Set([...(args.beliefId ? [args.beliefId] : []), ...(args.beliefIds ?? [])])];
    for (const id of ids) await requireOwned(ctx, me, "rmBeliefs", id);
    return await ctx.db.insert("rmCaptures", {
      ownerId: me.profile._id,
      visibility: "private",
      thought: cleanText(args.thought, 400, "The thought"),
      feeling: optionalText(args.feeling, 120, "The feeling"),
      isTrue: args.isTrue,
      isKind: args.isKind,
      isNecessary: args.isNecessary,
      friendSays: optionalText(args.friendSays, 400, "What a friend would say"),
      beliefId: ids[0],
      beliefIds: ids.length ? ids : undefined,
      createdAt: Date.now(),
    });
  },
});

export const removeCapture = mutation({
  args: { id: v.id("rmCaptures") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmCaptures", args.id);
    await ctx.db.delete(row._id);
  },
});

// Evidence for the new

export const evidence = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    return (await ctx.db.query("rmEvidence").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).collect()).sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const addEvidence = mutation({
  args: { beliefId: v.id("rmBeliefs"), text: v.string() },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    await requireOwned(ctx, me, "rmBeliefs", args.beliefId);
    return await ctx.db.insert("rmEvidence", { ownerId: me.profile._id, visibility: "private", beliefId: args.beliefId, text: cleanText(args.text, 400, "The moment"), createdAt: Date.now() });
  },
});

/**
 * A moment that proved a line she hasn't written down yet (Jen, 2026-12-01):
 * the truer line is typed right there, the old one it answers is optional,
 * and both are kept together with the moment.
 */
export const addEvidenceForNewLine = mutation({
  args: { newLine: v.string(), oldLine: v.optional(v.string()), text: v.string() },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const beliefId = await ctx.db.insert("rmBeliefs", {
      ownerId: me.profile._id,
      visibility: "private",
      oldLine: optionalText(args.oldLine, 200, "The old line") ?? "Not written yet",
      newLine: cleanText(args.newLine, 300, "The truer line"),
      createdAt: Date.now(),
    });
    await ctx.db.insert("rmEvidence", { ownerId: me.profile._id, visibility: "private", beliefId, text: cleanText(args.text, 400, "The moment"), createdAt: Date.now() });
    return beliefId;
  },
});

/**
 * One moment, several lines (Jen, 2026-12-01: start with the moment, then
 * tap every line it proves). A line typed on the spot is created first.
 */
export const addEvidenceMany = mutation({
  args: { beliefIds: v.array(v.id("rmBeliefs")), text: v.string(), newLine: v.optional(v.string()), oldLine: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const text = cleanText(args.text, 400, "The moment");
    const ids: Id<"rmBeliefs">[] = [];
    for (const id of args.beliefIds) {
      await requireOwned(ctx, me, "rmBeliefs", id);
      if (!ids.includes(id)) ids.push(id);
    }
    const newLine = optionalText(args.newLine, 300, "The truer line");
    if (newLine) {
      ids.push(await ctx.db.insert("rmBeliefs", { ownerId: me.profile._id, visibility: "private", oldLine: optionalText(args.oldLine, 200, "The old line") ?? "Not written yet", newLine, createdAt: Date.now() }));
    }
    if (ids.length === 0) throw new ConvexError("Tap a line this proved, or write one.");
    for (const beliefId of ids) await ctx.db.insert("rmEvidence", { ownerId: me.profile._id, visibility: "private", beliefId, text, createdAt: Date.now() });
    return ids;
  },
});

/**
 * Every line with all its proof in one place: what was written here, what a
 * Live It step proved, what Noticed filed against the old line, and the
 * Evidence Bank entries about this person that aren't tied to a line yet.
 */
export const gathered = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    const owner = me.profile._id;
    const beliefs = (await ctx.db.query("rmBeliefs").withIndex("by_owner", (q) => q.eq("ownerId", owner)).collect()).sort((a, b) => b.createdAt - a.createdAt);
    const evidence = await ctx.db.query("rmEvidence").withIndex("by_owner", (q) => q.eq("ownerId", owner)).collect();
    const steps = await ctx.db.query("rmSteps").withIndex("by_owner", (q) => q.eq("ownerId", owner)).collect();
    const fromStep = new Set(steps.map((s) => s.evidenceId).filter(Boolean) as string[]);
    const noticed = await ctx.db.query("rcNoticed").withIndex("by_owner_time", (q) => q.eq("ownerId", owner)).order("desc").take(400);
    const filed = new Set(evidence.map((e) => e.sourceId).filter(Boolean) as string[]);
    const bankRows = await ctx.db.query("tendEvidence").withIndex("by_about_time", (q) => q.eq("aboutProfileId", owner)).order("desc").take(60);
    const lines = beliefs.map((b) => {
      const items: { key: string; text: string; source: EvidenceSource; createdAt: number; id?: Id<"rmEvidence"> }[] = [];
      for (const e of evidence.filter((x) => x.beliefId === b._id)) items.push({ key: e._id, text: e.text, source: (e.source as EvidenceSource | undefined) ?? (fromStep.has(e._id) ? "live" : "here"), createdAt: e.createdAt, id: e._id });
      for (const n of noticed) {
        const m = noticedMatchesLine(b.oldLine, n);
        if (m) items.push({ key: `${n._id}`, text: m.note ? m.note : entryLine(n), source: "noticed", createdAt: n.createdAt });
      }
      return { belief: b, items: items.sort((x, y) => y.createdAt - x.createdAt) };
    });
    const bank = bankRows.filter((r) => !filed.has(r._id)).map((r) => ({ id: r._id, text: r.text, showed: r.showed, createdAt: r.createdAt }));
    return { lines, bank };
  },
});

/** File an Evidence Bank entry under a line, once. */
export const fileFromBank = mutation({
  args: { tendId: v.id("tendEvidence"), beliefId: v.id("rmBeliefs") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    await requireOwned(ctx, me, "rmBeliefs", args.beliefId);
    const row = await ctx.db.get(args.tendId);
    if (!row || row.aboutProfileId !== me.profile._id) throw new ConvexError("That entry isn't about you.");
    const already = (await ctx.db.query("rmEvidence").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).collect()).find((e) => e.sourceId === args.tendId && e.beliefId === args.beliefId);
    if (already) return already._id;
    return await ctx.db.insert("rmEvidence", { ownerId: me.profile._id, visibility: "private", beliefId: args.beliefId, text: `${row.text}${row.showed ? ` → ${row.showed}` : ""}`.slice(0, 400), source: "tend", sourceId: args.tendId, createdAt: Date.now() });
  },
});

export const removeEvidence = mutation({
  args: { id: v.id("rmEvidence") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const row = await requireOwned(ctx, me, "rmEvidence", args.id);
    await ctx.db.delete(row._id);
  },
});

// Live It

export const steps = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMe(ctx);
    return (await ctx.db.query("rmSteps").withIndex("by_owner", (q) => q.eq("ownerId", me.profile._id)).collect()).sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const addStep = mutation({
  args: { beliefId: v.id("rmBeliefs"), text: v.string(), arena: v.optional(arena), source: v.union(v.literal("library"), v.literal("coach"), v.literal("own")), prediction: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    await requireOwned(ctx, me, "rmBeliefs", args.beliefId);
    return await ctx.db.insert("rmSteps", {
      ownerId: me.profile._id,
      visibility: "private",
      beliefId: args.beliefId,
      text: cleanText(args.text, 300, "The step"),
      arena: args.arena,
      source: args.source,
      status: "planned",
      prediction: optionalText(args.prediction, 300, "What the old line says will happen"),
      createdAt: Date.now(),
    });
  },
});

/** Done: what actually happened, and, when it proved the truer line, straight into Evidence. */
export const completeStep = mutation({
  args: { id: v.id("rmSteps"), happened: v.string(), provedIt: v.boolean() },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const step = await requireOwned(ctx, me, "rmSteps", args.id);
    const happened = cleanText(args.happened, 400, "What happened");
    let evidenceId = step.evidenceId;
    if (args.provedIt && !evidenceId) {
      evidenceId = await ctx.db.insert("rmEvidence", { ownerId: me.profile._id, visibility: "private", beliefId: step.beliefId, text: `${step.text} → ${happened}`.slice(0, 400), createdAt: Date.now() });
    }
    await ctx.db.patch(step._id, { status: "done", happened, evidenceId, doneAt: Date.now() });
  },
});

export const skipStep = mutation({
  args: { id: v.id("rmSteps") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const step = await requireOwned(ctx, me, "rmSteps", args.id);
    await ctx.db.patch(step._id, { status: "skipped", doneAt: Date.now() });
  },
});

export const removeStep = mutation({
  args: { id: v.id("rmSteps") },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const step = await requireOwned(ctx, me, "rmSteps", args.id);
    await ctx.db.delete(step._id);
  },
});

export const setSettings = mutation({
  args: { rehearseDaily: v.boolean() },
  handler: async (ctx, args) => {
    const me = await requireMe(ctx);
    const current = (me.profile.moduleSettings?.["renewed-mind"] as Record<string, unknown> | undefined) ?? {};
    await ctx.db.patch(me.profile._id, { moduleSettings: { ...me.profile.moduleSettings, "renewed-mind": { ...current, rehearseDaily: args.rehearseDaily } } });
  },
});
