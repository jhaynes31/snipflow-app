import { Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addPlanItem, deletePlanItem, getWeekPlan, makePlanCarousel, planWeek, swapPlanItem, updatePlanItem, writePlanScript, type PlanItem, type PlanItemPatch, type WeekPlan } from "~/server/planner";
import { CAROUSELS_PER_DAY, VIDEOS_PER_DAY } from "~/lib/brand";
import { TONES, DEFAULT_TONE } from "~/lib/contentOptions";
import { LENGTHS, SERIES, VIDEO_FORMATS, formatRunTime, pillarLabel, prompterParts, seriesLabel, formatLabel } from "~/lib/scriptFormats";
import { DAY_SHORT, PLAN_STATUSES, addDays, buildFilmingQueue, dayLabel, statusLabel, statusesFor, weekLabel, type PlanStatus } from "~/lib/weekPlan";
import PostingKitPanel from "~/components/generator/PostingKitPanel";
import RecordThisButton from "~/components/studio/RecordThisButton";
import PrompterQueue, { type QueueEntry } from "~/components/planner/PrompterQueue";
import { errorText } from "~/lib/errorText";

export type PlannerView = "grid" | "film" | "post";

const card = "rounded-xl border border-[#24364f] bg-[#111a28] p-4 space-y-3";
const btn = "px-3 py-1.5 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-xs disabled:opacity-50";
const gold = "px-4 py-2 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold text-sm font-display transition-all disabled:opacity-50";
const select = "rounded-lg bg-[#0d1520] border border-[#24364f] text-[#e8e4da] text-xs px-2 py-1.5";
const input = "w-full rounded-lg bg-[#0d1520] border border-[#24364f] text-[#e8e4da] text-sm px-3 py-2";

const STATUS_COLOR: Record<PlanStatus, string> = {
  planned: "bg-[#24364f]/60 text-[#9aa3b2]",
  filmed: "bg-[#c8a24b]/20 text-[#c8a24b]",
  edited: "bg-[#c8a24b]/30 text-[#f0d58a]",
  posted_tiktok: "bg-[#2f8f5b]/30 text-[#7fd08a]",
  posted_youtube: "bg-[#2f8f5b]/50 text-[#b7f0c0]",
};

const FORMAT_ICON: Record<string, string> = { talking: "🎙️", overlay: "🎞️", freeflow: "💬" };
const itemIcon = (i: PlanItem) => (i.kind === "carousel" ? "🖼️" : FORMAT_ICON[i.format ?? "talking"]);
const itemTitle = (i: PlanItem) => i.script?.title || i.carousel?.title || "";
const isReady = (i: PlanItem) => (i.kind === "video" ? !!i.script : !!i.carousel);

function queueEntry(i: PlanItem): QueueEntry | null {
  if (!i.script) return null;
  return { id: i.id, title: i.script.title || i.topic, scriptId: i.script.id, parts: prompterParts({ hook: i.script.hook, body: i.script.script, callToAction: i.script.callToAction }) };
}

/**
 * The Week Planner. Plan a week in one press, look it over day by day,
 * write the scripts and carousels, film from a queue, and post from a kit.
 */
export default function WeekPlanner({ week, day, view }: { week: string; day?: number; view: PlannerView }) {
  const navigate = useNavigate();
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tone, setTone] = useState<string>(DEFAULT_TONE);
  const [carouselsPerDay, setCarouselsPerDay] = useState<number>(CAROUSELS_PER_DAY.max);
  const [planning, setPlanning] = useState(false);
  const [busy, setBusy] = useState<Record<number, string>>({});
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);

  const go = useCallback((patch: { week?: string; day?: number; view?: PlannerView }) => navigate({ to: "/admin/planner", search: (s: Record<string, unknown>) => ({ ...s, ...patch }) as never }), [navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPlan(await getWeekPlan({ data: { weekStart: week } }));
    } catch (e) {
      setError(errorText(e, "Could not load this week."));
    } finally {
      setLoading(false);
    }
  }, [week]);
  useEffect(() => {
    void load();
  }, [load]);

  const items = plan?.items ?? [];
  const replaceItem = useCallback((item: PlanItem) => setPlan((p) => (p ? { ...p, items: p.items.map((i) => (i.id === item.id ? item : i)) } : p)), []);
  const dropItem = useCallback((id: number) => setPlan((p) => (p ? { ...p, items: p.items.filter((i) => i.id !== id) } : p)), []);

  const counts = useMemo(() => {
    const videos = items.filter((i) => i.kind === "video");
    const carousels = items.filter((i) => i.kind === "carousel");
    return {
      videos: videos.length,
      scripts: videos.filter((i) => i.script).length,
      carousels: carousels.length,
      made: carousels.filter((i) => i.carousel).length,
      filmed: videos.filter((i) => i.status !== "planned").length,
      posted: items.filter((i) => i.status === "posted_tiktok" || i.status === "posted_youtube").length,
    };
  }, [items]);

  const handlePlan = useCallback(async () => {
    if (items.length && !confirm("This replaces everything planned for this week, including the links to its scripts and carousels (the saved scripts themselves stay in the library). Continue?")) return;
    setPlanning(true);
    setError("");
    try {
      const res = await planWeek({ data: { weekStart: week, tone, carouselsPerDay } });
      if (!res.ok || !res.plan) setError(res.error || "Could not plan the week.");
      else {
        setPlan(res.plan);
        setSelected(null);
      }
    } catch (e) {
      setError(errorText(e, "Could not plan the week."));
    } finally {
      setPlanning(false);
    }
  }, [items.length, week, tone, carouselsPerDay]);

  /** Write one item: the script for a video, the carousel for a carousel. */
  const make = useCallback(
    async (item: PlanItem) => {
      setBusy((b) => ({ ...b, [item.id]: item.kind === "video" ? "Writing..." : "Making..." }));
      try {
        const res = item.kind === "video" ? await writePlanScript({ data: { id: item.id } }) : await makePlanCarousel({ data: { id: item.id } });
        if (!res.ok || !res.item) {
          setError(res.error || "Could not make that one.");
          return false;
        }
        replaceItem(res.item);
        return true;
      } catch (e) {
        setError(errorText(e, "Could not make that one."));
        return false;
      } finally {
        setBusy((b) => {
          const { [item.id]: _gone, ...rest } = b;
          return rest;
        });
      }
    },
    [replaceItem],
  );

  /** Write everything still missing for one day, or for the whole week. */
  const makeMissing = useCallback(
    async (dayFilter?: number) => {
      const todo = items.filter((i) => (dayFilter == null || i.day === dayFilter) && !isReady(i) && !(i.series === "ask_john" && !i.viewerQuestion));
      if (!todo.length) return;
      setError("");
      setProgress({ done: 0, total: todo.length, label: dayFilter == null ? "this week" : dayLabel(week, dayFilter) });
      let done = 0;
      for (const item of todo) {
        const ok = await make(item);
        done += 1;
        setProgress({ done, total: todo.length, label: dayFilter == null ? "this week" : dayLabel(week, dayFilter) });
        if (!ok) break;
      }
      setProgress(null);
    },
    [items, make, week],
  );

  const patch = useCallback(
    async (item: PlanItem, p: PlanItemPatch) => {
      try {
        const res = await updatePlanItem({ data: { id: item.id, patch: p } });
        if (!res.ok || !res.item) setError(res.error || "Could not save that change.");
        else replaceItem(res.item);
      } catch (e) {
        setError(errorText(e, "Could not save that change."));
      }
    },
    [replaceItem],
  );

  const swap = useCallback(
    async (item: PlanItem) => {
      if (isReady(item) && !confirm("Swapping the topic drops the script or carousel already written for it. Continue?")) return;
      setBusy((b) => ({ ...b, [item.id]: "Swapping..." }));
      try {
        const res = await swapPlanItem({ data: { id: item.id } });
        if (!res.ok || !res.item) setError(res.error || "Could not swap the topic.");
        else replaceItem(res.item);
      } finally {
        setBusy((b) => {
          const { [item.id]: _gone, ...rest } = b;
          return rest;
        });
      }
    },
    [replaceItem],
  );

  const remove = useCallback(
    async (item: PlanItem) => {
      if (!confirm("Remove this item from the plan? A saved script or carousel stays in its library.")) return;
      const res = await deletePlanItem({ data: { id: item.id } });
      if (!res.ok) setError(res.error || "Could not remove it.");
      else {
        dropItem(item.id);
        setSelected(null);
      }
    },
    [dropItem],
  );

  const add = useCallback(
    async (d: number, kind: "video" | "carousel") => {
      try {
        const res = await addPlanItem({ data: { weekStart: week, day: d, kind, tone } });
        if (!res.ok || !res.item) setError(res.error || "Could not add an item.");
        else {
          const item = res.item;
          setPlan((p) => (p ? { ...p, items: [...p.items, item] } : p));
          setSelected(item.id);
        }
      } catch (e) {
        setError(errorText(e, "Could not add an item."));
      }
    },
    [week, tone],
  );

  const todayIndex = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    for (let d = 0; d < 7; d++) if (addDays(week, d) === today) return d;
    return -1;
  }, [week]);
  const activeDay = day ?? (todayIndex >= 0 ? todayIndex : 0);

  return (
    <div className="space-y-5" data-planner>
      {queue && (
        <PrompterQueue
          entries={queue}
          onClose={() => setQueue(null)}
          onDone={(e) => {
            const it = items.find((i) => i.id === e.id);
            if (it && it.status === "planned") void patch(it, { status: "filmed" });
          }}
        />
      )}

      {/* Week bar */}
      <section className={`${card} no-print`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => go({ week: addDays(week, -7) })} className={btn} aria-label="Previous week">
              ← Week
            </button>
            <h2 className="font-display text-[#c8a24b] text-lg" data-week-label>
              {weekLabel(week)}
            </h2>
            <button type="button" onClick={() => go({ week: addDays(week, 7) })} className={btn} aria-label="Next week">
              Week →
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-[#9aa3b2] text-xs">
              Tone{" "}
              <select value={tone} onChange={(e) => setTone(e.target.value)} className={select}>
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[#9aa3b2] text-xs">
              Carousels a day{" "}
              <select value={carouselsPerDay} onChange={(e) => setCarouselsPerDay(Number(e.target.value))} className={select}>
                <option value={1}>1</option>
                <option value={2}>2</option>
              </select>
            </label>
            <button type="button" onClick={handlePlan} disabled={planning} className={gold} data-plan-week>
              {planning ? "Planning..." : items.length ? "Plan this week again" : "Plan this week"}
            </button>
          </div>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9aa3b2]" data-week-summary>
            <span>
              🎙️ {counts.videos} videos · {counts.scripts} scripts written
            </span>
            <span>
              🖼️ {counts.carousels} carousels · {counts.made} made
            </span>
            <span>🎥 {counts.filmed} filmed or further</span>
            <span>📱 {counts.posted} posted</span>
            <button type="button" onClick={() => makeMissing()} disabled={!!progress || counts.scripts + counts.made === items.length} className={btn} data-write-all>
              {progress ? `Writing ${progress.done} of ${progress.total} for ${progress.label}...` : "Write everything still missing"}
            </button>
          </div>
        )}
        {plan?.note && items.length > 0 && <p className="text-[#6b7686] text-xs">{plan.note}</p>}
        {error && <div className="p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm">{error}</div>}
        <div className="flex gap-2 flex-wrap" role="tablist">
          {(
            [
              ["grid", "📋 Review grid"],
              ["film", "🎥 Filming queue"],
              ["post", "📱 Posting kit"],
            ] as Array<[PlannerView, string]>
          ).map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => go({ view: v })} className={`px-3 py-1.5 rounded-full border text-xs ${view === v ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold" : "bg-[#162235] text-[#e8e4da] border-[#24364f]"}`} data-view={v}>
              {label}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <p className="text-center text-[#9aa3b2] text-sm py-8">Opening the week...</p>
      ) : items.length === 0 ? (
        <section className={`${card} text-center py-10`}>
          <p className="text-[#e8e4da] font-display text-lg">Nothing planned for this week yet.</p>
          <p className="text-[#9aa3b2] text-sm max-w-xl mx-auto">
            Press Plan this week to lay out {VIDEOS_PER_DAY} videos a day ({VIDEO_FORMATS.map((f) => `${f.perDay} ${f.short.toLowerCase()}`).join(", ")}) and {carouselsPerDay} carousel{carouselsPerDay > 1 ? "s" : ""} a day, spread across the pillars and series, with insurance kept to a small share.
          </p>
        </section>
      ) : view === "grid" ? (
        <ReviewGrid week={week} items={items} selected={selected} onSelect={setSelected} busy={busy} onMake={make} onMakeDay={makeMissing} onPatch={patch} onSwap={swap} onRemove={remove} onAdd={add} onPrompter={(i) => {
          const e = queueEntry(i);
          if (e) setQueue([e]);
        }} />
      ) : view === "film" ? (
        <FilmingQueue week={week} day={activeDay} items={items} onDay={(d) => go({ day: d })} onPatch={patch} onStart={(entries) => setQueue(entries)} onMakeDay={makeMissing} progress={progress} busy={busy} />
      ) : (
        <PostingView week={week} day={activeDay} items={items} onDay={(d) => go({ day: d })} onPatch={patch} />
      )}
    </div>
  );
}

// ── Review grid ────────────────────────────────────────────────────

function DayPicker({ week, day, onDay, items }: { week: string; day: number; onDay: (d: number) => void; items: PlanItem[] }) {
  return (
    <div className="flex gap-1.5 flex-wrap no-print" role="tablist" aria-label="Day">
      {DAY_SHORT.map((label, d) => {
        const n = items.filter((i) => i.day === d).length;
        return (
          <button key={label} type="button" role="tab" aria-selected={day === d} onClick={() => onDay(d)} className={`px-3 py-1.5 rounded-lg border text-xs ${day === d ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold" : "bg-[#162235] text-[#e8e4da] border-[#24364f]"}`} data-day={d}>
            {label} <span className="opacity-70">{n}</span>
          </button>
        );
      })}
      <span className="text-[#9aa3b2] text-xs self-center ml-1">{dayLabel(week, day, true)}</span>
    </div>
  );
}

function StatusChip({ status }: { status: PlanStatus }) {
  const s = PLAN_STATUSES.find((x) => x.id === status) ?? PLAN_STATUSES[0];
  return (
    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap ${STATUS_COLOR[status]}`} data-status={status}>
      {s.icon} {s.label}
    </span>
  );
}

function ReviewGrid(props: {
  week: string;
  items: PlanItem[];
  selected: number | null;
  onSelect: (id: number | null) => void;
  busy: Record<number, string>;
  onMake: (i: PlanItem) => Promise<boolean>;
  onMakeDay: (d: number) => void;
  onPatch: (i: PlanItem, p: PlanItemPatch) => Promise<void>;
  onSwap: (i: PlanItem) => void;
  onRemove: (i: PlanItem) => void;
  onAdd: (d: number, kind: "video" | "carousel") => void;
  onPrompter: (i: PlanItem) => void;
}) {
  const { week, items, selected, onSelect } = props;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-7 gap-3" data-review-grid>
      {DAY_SHORT.map((_, d) => {
        const mine = items.filter((i) => i.day === d);
        const missing = mine.filter((i) => !isReady(i)).length;
        return (
          <section key={d} className="rounded-xl border border-[#24364f] bg-[#111a28] p-3 space-y-2 min-w-0" data-day-card={d}>
            <header className="flex items-center justify-between gap-1">
              <h3 className="font-display text-[#c8a24b] text-sm">{dayLabel(week, d)}</h3>
              <span className="text-[#6b7686] text-[10px]">
                {mine.length} pieces{missing ? ` · ${missing} to write` : " · all written"}
              </span>
            </header>
            <div className="flex gap-1 flex-wrap">
              <button type="button" onClick={() => props.onMakeDay(d)} disabled={!missing} className={btn} data-write-day={d}>
                ✍️ Write the day
              </button>
              <button type="button" onClick={() => props.onAdd(d, "video")} className={btn} title="Add a video (for an Ask John question, say)">
                + Video
              </button>
              <button type="button" onClick={() => props.onAdd(d, "carousel")} className={btn}>
                + Carousel
              </button>
            </div>
            <ol className="space-y-1">
              {mine.map((i) => (
                <li key={i.id} data-plan-item={i.id} data-kind={i.kind}>
                  <button type="button" onClick={() => onSelect(selected === i.id ? null : i.id)} className={`w-full text-left rounded-lg border px-2 py-1.5 text-xs transition-all ${selected === i.id ? "border-[#c8a24b] bg-[#0d1520]" : "border-[#24364f] bg-[#0d1520]/50 hover:border-[#c8a24b]/50"}`}>
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden="true">{itemIcon(i)}</span>
                      <span className="text-[#e8e4da] truncate flex-1">{i.topic}</span>
                      {props.busy[i.id] ? <span className="text-[#c8a24b] text-[10px]">{props.busy[i.id]}</span> : <StatusChip status={i.status} />}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-[#9aa3b2]">
                      <span className="px-1 rounded bg-[#c8a24b]/10 text-[#c8a24b] truncate">{seriesLabel(i.series)}</span>
                      <span className="truncate">{isReady(i) ? itemTitle(i) : i.kind === "video" ? "no script yet" : "not made yet"}</span>
                    </div>
                  </button>
                  {selected === i.id && <ItemEditor item={i} busy={props.busy[i.id]} onMake={props.onMake} onPatch={props.onPatch} onSwap={props.onSwap} onRemove={props.onRemove} onPrompter={props.onPrompter} />}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

// ── Item editor ────────────────────────────────────────────────────

function ItemEditor({ item, busy, onMake, onPatch, onSwap, onRemove, onPrompter }: { item: PlanItem; busy?: string; onMake: (i: PlanItem) => Promise<boolean>; onPatch: (i: PlanItem, p: PlanItemPatch) => Promise<void>; onSwap: (i: PlanItem) => void; onRemove: (i: PlanItem) => void; onPrompter: (i: PlanItem) => void }) {
  const [draft, setDraft] = useState({ topic: item.topic, fact: item.fact, painPoint: item.painPoint, viewerQuestion: item.viewerQuestion });
  useEffect(() => setDraft({ topic: item.topic, fact: item.fact, painPoint: item.painPoint, viewerQuestion: item.viewerQuestion }), [item.id, item.topic, item.fact, item.painPoint, item.viewerQuestion]);
  const dirty = draft.topic !== item.topic || draft.fact !== item.fact || draft.painPoint !== item.painPoint || draft.viewerQuestion !== item.viewerQuestion;
  const ready = isReady(item);
  const [err, setErr] = useState("");
  return (
    <div className="mt-1 rounded-lg border border-[#c8a24b]/40 bg-[#0d1520] p-3 space-y-3 text-xs" data-item-editor>
      <div className="grid grid-cols-2 gap-2">
        {item.kind === "video" && (
          <label className="text-[#9aa3b2]">
            Format
            <select value={item.format} onChange={(e) => onPatch(item, { format: e.target.value })} className={`${select} w-full mt-0.5`} data-edit-format>
              {VIDEO_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-[#9aa3b2]">
          Series
          <select value={item.series} onChange={(e) => onPatch(item, { series: e.target.value })} className={`${select} w-full mt-0.5`} data-edit-series>
            {SERIES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {item.kind === "video" && (
          <label className="text-[#9aa3b2]">
            Length
            <select value={item.length} onChange={(e) => onPatch(item, { length: e.target.value })} className={`${select} w-full mt-0.5`}>
              {LENGTHS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-[#9aa3b2]">
          Tone
          <select value={item.tone} onChange={(e) => onPatch(item, { tone: e.target.value })} className={`${select} w-full mt-0.5`}>
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[#9aa3b2]">
          Status
          <select value={item.status} onChange={(e) => onPatch(item, { status: e.target.value })} className={`${select} w-full mt-0.5`} data-edit-status>
            {statusesFor(item.kind).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-[#6b7686]">Pillar: {pillarLabel(item.pillar)}</p>
      <label className="block text-[#9aa3b2]">
        Topic
        <input value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} className={`${input} mt-0.5`} />
      </label>
      <label className="block text-[#9aa3b2]">
        Supporting fact
        <textarea value={draft.fact} onChange={(e) => setDraft({ ...draft, fact: e.target.value })} rows={3} className={`${input} mt-0.5`} />
      </label>
      <label className="block text-[#9aa3b2]">
        Viewer's situation (pain point)
        <input value={draft.painPoint} onChange={(e) => setDraft({ ...draft, painPoint: e.target.value })} className={`${input} mt-0.5`} />
      </label>
      {item.series === "ask_john" && (
        <label className="block text-[#9aa3b2]">
          The viewer's question, in their words (no names)
          <textarea value={draft.viewerQuestion} onChange={(e) => setDraft({ ...draft, viewerQuestion: e.target.value })} rows={2} className={`${input} mt-0.5`} data-edit-question placeholder="Why is my first paycheck so much smaller than I expected?" />
        </label>
      )}
      {dirty && (
        <button
          type="button"
          onClick={async () => {
            await onPatch(item, draft);
          }}
          className={gold}
        >
          Save changes
        </button>
      )}
      <div className="flex gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={async () => {
            setErr("");
            if (ready && !confirm(item.kind === "video" ? "Write a fresh script for this one? The current script is replaced." : "Make a fresh carousel for this one? The current one is replaced.")) return;
            await onMake(item);
          }}
          disabled={!!busy}
          className={gold}
          data-make-item
        >
          {busy ? busy : item.kind === "video" ? (ready ? "↻ Rewrite the script" : "✍️ Write the script") : ready ? "↻ Remake the carousel" : "🖼️ Make the carousel"}
        </button>
        <button type="button" onClick={() => onSwap(item)} disabled={!!busy} className={btn} data-swap-item>
          🔀 Swap topic
        </button>
        <button type="button" onClick={() => onRemove(item)} className={`${btn} text-red-300`}>
          🗑️ Remove
        </button>
      </div>
      {err && <p className="text-red-300">{err}</p>}

      {item.script && (
        <div className="space-y-2 border-t border-[#24364f] pt-2" data-item-script>
          <p className="text-[#e8e4da] font-display text-sm">{item.script.title}</p>
          <p className="text-[#9aa3b2]">
            Hook: <span className="text-[#e8e4da]">{item.script.hook}</span>
          </p>
          <p className="text-[#9aa3b2]">
            ⏱ {formatRunTime(item.script.runTimeSeconds)} · {formatLabel(item.script.format)}
          </p>
          <div className="flex gap-1.5 flex-wrap">
            <button type="button" onClick={() => onPrompter(item)} className={btn}>
              🎥 Prompter
            </button>
            <RecordThisButton className={btn} handoff={() => ({ source: "script", recruiting: false, title: item.script!.title, topic: item.topic, painPoint: item.painPoint, tone: item.tone, script: prompterParts({ hook: item.script!.hook, body: item.script!.script, callToAction: item.script!.callToAction }), scriptId: item.script!.id })} onError={setErr} />
            <Link to="/admin/forge" search={{ tab: "script", view: "saved" } as never} className={btn}>
              📚 Open in saved scripts
            </Link>
          </div>
          <PostingKitPanel compact source={{ title: item.script.title, caption: item.script.caption, callToAction: item.script.callToAction, hashtags: item.script.hashtags }} onError={setErr} />
        </div>
      )}
      {item.carousel && (
        <div className="space-y-2 border-t border-[#24364f] pt-2" data-item-carousel>
          <p className="text-[#e8e4da] font-display text-sm">
            {item.carousel.title} <span className="text-[#9aa3b2] font-body text-xs">· {item.carousel.slideCount} slides</span>
          </p>
          <Link to="/admin/forge" search={{ tab: "carousel", view: "saved" } as never} className={btn}>
            🖼️ Open in saved carousels to edit and export
          </Link>
          <PostingKitPanel compact source={{ title: item.carousel.title, caption: item.carousel.caption, callToAction: item.carousel.callToAction, hashtags: item.carousel.hashtags }} onError={setErr} />
        </div>
      )}
    </div>
  );
}

// ── Filming queue ──────────────────────────────────────────────────

function FilmingQueue({ week, day, items, onDay, onPatch, onStart, onMakeDay, progress, busy }: { week: string; day: number; items: PlanItem[]; onDay: (d: number) => void; onPatch: (i: PlanItem, p: PlanItemPatch) => Promise<void>; onStart: (entries: QueueEntry[]) => void; onMakeDay: (d: number) => void; progress: { done: number; total: number } | null; busy: Record<number, string> }) {
  const mine = items.filter((i) => i.day === day);
  const groups = buildFilmingQueue(mine);
  const ordered = groups.flatMap((g) => g.batches.flatMap((b) => b.items));
  const entries = ordered.map(queueEntry).filter((e): e is QueueEntry => !!e);
  const missing = ordered.filter((i) => !i.script).length;
  const shirts = groups.reduce((n, g) => n + g.batches.length, 0);
  let n = 0;
  return (
    <div className="space-y-3">
      <DayPicker week={week} day={day} onDay={onDay} items={items} />
      <section className={`${card} print-sheet`} data-filming-queue>
        <header className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="font-display text-[#c8a24b] text-lg">Filming queue · {dayLabel(week, day, true)}</h3>
            <p className="text-[#9aa3b2] text-xs">
              {ordered.length} videos in {groups.length} setups, {shirts} shirts. Film one format at a time; change your shirt (or the background) where the list says so, so the day's posts do not all look like one sitting.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap no-print">
            <button type="button" onClick={() => onStart(entries)} disabled={!entries.length} className={gold} data-start-queue>
              🎥 Start the prompter queue ({entries.length})
            </button>
            {missing > 0 && (
              <button type="button" onClick={() => onMakeDay(day)} disabled={!!progress} className={btn}>
                {progress ? `Writing ${progress.done} of ${progress.total}...` : `✍️ Write the ${missing} missing script${missing > 1 ? "s" : ""}`}
              </button>
            )}
            <button type="button" onClick={() => window.print()} className={btn} data-print-queue>
              🖨️ Print this list
            </button>
          </div>
        </header>
        {groups.length === 0 && <p className="text-[#9aa3b2] text-sm">No videos planned for this day.</p>}
        {groups.map((g) => (
          <div key={g.format} className="space-y-2" data-queue-group={g.format}>
            <h4 className="font-display text-[#e8e4da] text-sm border-b border-[#24364f] pb-1">
              {FORMAT_ICON[g.format]} {g.label} · {g.batches.reduce((x, b) => x + b.items.length, 0)}
            </h4>
            {g.batches.map((b) => (
              <div key={b.shirt} className="space-y-1">
                <p className="text-[#c8a24b] text-xs font-bold" data-shirt={b.shirt}>
                  👕 Shirt {b.shirt}
                </p>
                <ol className="space-y-1">
                  {b.items.map((i) => {
                    n += 1;
                    return (
                      <li key={i.id} className="flex items-start gap-2 rounded-lg border border-[#24364f] bg-[#0d1520]/50 px-3 py-2 text-xs" data-queue-item={i.id}>
                        <span className="text-[#9aa3b2] w-5 shrink-0">{n}.</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[#e8e4da]">
                            {i.script?.title || i.topic} <span className="text-[#9aa3b2]">· {seriesLabel(i.series)}</span>
                          </p>
                          {i.script ? <p className="text-[#9aa3b2] truncate">Hook: {i.script.hook} · ⏱ {formatRunTime(i.script.runTimeSeconds)}</p> : <p className="text-red-300">No script yet{busy[i.id] ? ` · ${busy[i.id]}` : ""}</p>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <StatusChip status={i.status} />
                          {i.status === "planned" && i.script && (
                            <button type="button" onClick={() => onPatch(i, { status: "filmed" })} className={btn} data-mark-filmed>
                              ✅ Filmed
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        ))}
        {mine.some((i) => i.kind === "carousel") && (
          <p className="text-[#9aa3b2] text-xs">
            Also today: {mine.filter((i) => i.kind === "carousel").length} carousel{mine.filter((i) => i.kind === "carousel").length > 1 ? "s" : ""} (no filming; export them from saved carousels).
          </p>
        )}
      </section>
    </div>
  );
}

// ── Posting view ───────────────────────────────────────────────────

function PostingView({ week, day, items, onDay, onPatch }: { week: string; day: number; items: PlanItem[]; onDay: (d: number) => void; onPatch: (i: PlanItem, p: PlanItemPatch) => Promise<void> }) {
  const mine = items.filter((i) => i.day === day);
  const [err, setErr] = useState("");
  return (
    <div className="space-y-3">
      <DayPicker week={week} day={day} onDay={onDay} items={items} />
      {err && <p className="text-red-300 text-sm">{err}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-posting-view>
        {mine.map((i) => {
          const src = i.script ? { title: i.script.title, caption: i.script.caption, callToAction: i.script.callToAction, hashtags: i.script.hashtags } : i.carousel ? { title: i.carousel.title, caption: i.carousel.caption, callToAction: i.carousel.callToAction, hashtags: i.carousel.hashtags } : null;
          return (
            <section key={i.id} className={card} data-post-item={i.id}>
              <header className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[#e8e4da] text-sm">
                  {itemIcon(i)} {src?.title || i.topic} <span className="text-[#9aa3b2] text-xs">· {seriesLabel(i.series)}</span>
                </p>
                <select value={i.status} onChange={(e) => onPatch(i, { status: e.target.value })} className={select} aria-label="Status" data-post-status>
                  {statusesFor(i.kind).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {statusLabel(s.id)}
                    </option>
                  ))}
                </select>
              </header>
              {src ? <PostingKitPanel compact source={src} onError={setErr} /> : <p className="text-[#9aa3b2] text-xs">{i.kind === "video" ? "Write the script first (Review grid)." : "Make the carousel first (Review grid)."}</p>}
            </section>
          );
        })}
        {mine.length === 0 && <p className="text-[#9aa3b2] text-sm">Nothing planned for this day.</p>}
      </div>
    </div>
  );
}
