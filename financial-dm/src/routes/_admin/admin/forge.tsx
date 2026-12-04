import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { getRandomTopics, type TopicPick, type TopicSelection } from "~/server/topics";
import TopicPainPointPicker from "~/components/generator/TopicPainPointPicker";
import ToneControls from "~/components/generator/ToneControls";
import ScriptGenerator from "~/components/ScriptGenerator";
import CarouselGenerator from "~/components/CarouselGenerator";
import SocialCardGenerator from "~/components/SocialCardGenerator";
import SavedScripts from "~/components/SavedScripts";
import SavedCarousels from "~/components/SavedCarousels";
import SavedSocialCards from "~/components/SavedSocialCards";
import BrollTab from "~/components/BrollTab";
import ClipLibrary from "~/components/ClipLibrary";
import { getClips } from "~/server/clips";
import type { ClipSummary } from "~/lib/brollUtils";
import SavedBroll from "~/components/SavedBroll";
import { DEFAULT_TONE } from "~/lib/contentOptions";
import { BRAND_NAME, BRAND_TAGLINE } from "~/lib/brand";
import type { PillarId } from "~/lib/scriptFormats";

/**
 * The content hub. One shell, one topic and pain point pick, one tone
 * setting, shared by every tool. Each tab owns only what is specific to its
 * medium (hook aim, card format, deck editor) and its saved library.
 *
 * URL state: /admin/forge?tab=script|carousel|card|broll&view=forge|saved
 */

export const GENERATOR_TABS = ["script", "carousel", "card", "broll"] as const;
export type GeneratorTab = (typeof GENERATOR_TABS)[number];
type View = "forge" | "saved";

const TAB_META: Record<GeneratorTab, { label: string; title: string; blurb: string; saved: string }> = {
  script: {
    label: "🎬 Script",
    title: "Scripts",
    blurb: "Pick a topic and the viewer's pain point, then get a 1 to 3 minute script with three hook options, captions, and hashtags.",
    saved: "Saved scripts",
  },
  carousel: {
    label: "🖼️ Carousel",
    title: "Carousels",
    blurb: "A swipeable slide deck you can edit, export as sharp 1080 by 1080 PNGs, and post with captions and hashtags.",
    saved: "Saved carousels",
  },
  card: {
    label: "🃏 Social card",
    title: "Social cards",
    blurb: "Myth or Math and stat cards, one per selected topic, with a shared caption and hashtag set.",
    saved: "Saved cards",
  },
  broll: {
    label: "🎞️ B roll",
    title: "B roll",
    blurb: "Write the script, then get real footage for every line of it, ready to download and edit, plus your own clip library.",
    saved: "My clip library",
  },
};

function normalizeTab(raw: unknown): GeneratorTab {
  return (GENERATOR_TABS as readonly string[]).includes(String(raw)) ? (raw as GeneratorTab) : "script";
}

export const Route = createFileRoute("/_admin/admin/forge")({
  validateSearch: (search: Record<string, unknown>): { tab: GeneratorTab; view: View } => ({
    tab: normalizeTab(search.tab),
    view: (search.view === "saved" ? "saved" : "forge") as View,
  }),
  component: GeneratorHub,
});

const tabBtn = (on: boolean) =>
  `px-5 py-3 rounded-lg font-display text-sm transition-all border ${on ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] shadow-lg shadow-[#c8a24b]/20" : "bg-[#111a28] text-[#9aa3b2] border-[#24364f] hover:border-[#c8a24b]/60 hover:text-[#e8e4da]"}`;
const subBtn = (on: boolean) =>
  `px-4 py-2 rounded-lg font-display text-xs transition-all border ${on ? "bg-[#c8a24b]/20 border-[#c8a24b]/50 text-[#c8a24b]" : "bg-[#111a28] text-[#9aa3b2] border-[#24364f] hover:border-[#c8a24b]/60 hover:text-[#e8e4da]"}`;

function GeneratorHub() {
  const { tab, view } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  // Shared across every tab.
  const [picks, setPicks] = useState<TopicPick[]>([]);
  const [selections, setSelections] = useState<TopicSelection[]>([]);
  const [rolling, setRolling] = useState(false);
  const [rollError, setRollError] = useState("");
  const [tone, setTone] = useState<string>(DEFAULT_TONE);
  const [pillar, setPillar] = useState<PillarId | undefined>(undefined);

  const pickerMode = tab === "card" ? "multi" : "single";

  // Moving from the multi select card tab back to a single select tab keeps
  // only the first selection so the picker never shows an impossible state.
  useEffect(() => {
    if (pickerMode === "single" && selections.length > 1) {
      setSelections(selections.slice(0, 1));
    }
  }, [pickerMode, selections]);

  const setTab = useCallback((next: GeneratorTab) => navigate({ search: { tab: next, view: "forge" } }), [navigate]);
  const setView = useCallback((next: View) => navigate({ search: { tab, view: next } }), [navigate, tab]);

  const handleRoll = useCallback(async () => {
    setRolling(true);
    setRollError("");
    try {
      // Send the topics already on screen so "Pick 3 more" never repeats them.
      const next = await getRandomTopics({ data: { exclude: picks.map((p) => p.topic), pillar } });
      setPicks(next);
      setSelections([]);
    } catch {
      setRollError("Could not load topics. Please try again.");
    } finally {
      setRolling(false);
    }
  }, [picks, pillar]);

  const meta = TAB_META[tab];
  const single = selections[0] ?? null;

  return (
    <main className="min-h-dvh py-6 px-4" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-6">
          <p className="text-[#c8a24b] text-xs uppercase tracking-[0.2em]">{BRAND_NAME} · {BRAND_TAGLINE}</p>
          <h1 className="text-2xl sm:text-4xl font-display text-[#e8e4da] mt-1">Content</h1>
          <p className="text-[#9aa3b2] text-xs mt-2">One topic, one pain point, one voice, every format.</p>
        </div>

        <nav className="flex justify-center gap-2 mb-3 flex-wrap" aria-label="Content tools">
          {GENERATOR_TABS.map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={tabBtn(tab === t)}>
              {TAB_META[t].label}
            </button>
          ))}
        </nav>

        <div className="flex justify-center gap-2 mb-8">
          <button type="button" onClick={() => setView("forge")} aria-pressed={view === "forge"} className={subBtn(view === "forge")}>
            Make
          </button>
          <button type="button" onClick={() => setView("saved")} aria-pressed={view === "saved"} className={subBtn(view === "saved")}>
            {meta.saved}
          </button>
        </div>

        {view === "saved" ? (
          <div>
            {tab === "script" && (
              <div className="space-y-8">
                <SavedScripts />
                <details className="rounded-xl border border-[#24364f] bg-[#111a28] p-5">
                  <summary className="cursor-pointer font-display text-[#c8a24b] text-lg">Saved shot lists</summary>
                  <div className="pt-4">
                    <SavedBroll />
                  </div>
                </details>
              </div>
            )}
            {tab === "carousel" && <SavedCarousels />}
            {tab === "card" && <SavedSocialCards />}
            {tab === "broll" && <BrollLibraryView />}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="font-display text-[#e8e4da] text-lg">{meta.title}</h2>
              <p className="text-[#6b7686] text-xs mt-1">{meta.blurb}</p>
            </div>

            <TopicPainPointPicker
              mode={pickerMode}
              picks={picks}
              selections={selections}
              rolling={rolling}
              onRoll={handleRoll}
              onChange={setSelections}
              heading={pickerMode === "multi" ? "Step 1: Pick topics (up to 3 cards)" : "Step 1: Pick a topic"}
              pillar={pillar}
              onPillar={(next) => {
                setPillar(next);
                setPicks([]);
                setSelections([]);
              }}
            />
            {rollError && <div className="text-center p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm">{rollError}</div>}

            <ToneControls tone={tone} onTone={setTone} />

            {tab === "script" && <ScriptGenerator selection={single} tone={tone} />}
            {tab === "carousel" && <CarouselGenerator selection={single} tone={tone} />}
            {tab === "card" && <SocialCardGenerator selections={selections} tone={tone} />}
            {tab === "broll" && <BrollTab selection={single} tone={tone} />}
          </div>
        )}
      </div>
    </main>
  );
}

/** The B roll tab's saved view: John's own footage. */
function BrollLibraryView() {
  const [clips, setClips] = useState<ClipSummary[]>([]);
  const [uploadsEnabled, setUploadsEnabled] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    getClips()
      .then((r) => {
        setClips(r.clips);
        setUploadsEnabled(r.uploadsEnabled);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);
  if (state === "loading") return <p className="text-[#9aa3b2] text-sm py-6 text-center" data-clips-loading>Opening the clip library...</p>;
  if (state === "error") return <p className="text-red-300 text-sm py-6 text-center" data-clips-error>Could not load the clip library. Refresh to try again.</p>;
  return <ClipLibrary clips={clips} uploadsEnabled={uploadsEnabled} onChange={setClips} defaultOpen />;
}
