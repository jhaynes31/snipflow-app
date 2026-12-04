import { useCallback, useRef, useState } from "react";
import type { CarouselResult } from "~/server/carouselGenerator";
import { generateCarousel, saveCarousel } from "~/server/carouselGenerator";
import type { TopicSelection } from "~/server/topics";
import { slugify, downloadSlidePng, downloadAllSlidesZip, downloadCarouselText, buildCarouselText } from "~/lib/carouselUtils";
import { applyCtaSlides, buildEditableDeck, makeElement, collectCustomBackgrounds, type EditableSlide, type SlideElement, type SlideBorderId } from "~/lib/slideEditor";
import CtaPanel from "~/components/generator/CtaPanel";
import { effectiveCta } from "~/lib/cta";
import EditableSlideCard from "~/components/EditableSlideCard";
import ExportStage from "~/components/ExportStage";
import SlideEditorPanel, { type SlideLook } from "~/components/SlideEditorPanel";
import CaptionHashtagPanel from "~/components/generator/CaptionHashtagPanel";
import PostingKitPanel from "~/components/generator/PostingKitPanel";
import { SERIES, seriesLabel, type SeriesId } from "~/lib/scriptFormats";

const card = "rounded-xl border border-[#24364f] bg-[#111a28] p-5 space-y-4";
const h2 = "font-display text-[#c8a24b] text-lg";
const btn = "shrink-0 px-4 py-2 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-sm disabled:opacity-50";
const smallBtn = "shrink-0 px-3 py-1.5 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-xs";

/**
 * Carousel tool. Topic, pain point, and tone come from the shared picker in
 * the parent; this component owns the series, the deck and its editor, the
 * 1080 by 1080 export, and the posting kit. Every deck ends with a Follow
 * for more slide carrying the handle.
 */
export default function CarouselGenerator({ selection, tone }: { selection: TopicSelection | null; tone: string }) {
  const [series, setSeries] = useState<SeriesId>("nobody_told_you");
  const [result, setResult] = useState<CarouselResult | null>(null);
  const [deck, setDeck] = useState<EditableSlide[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [downloadedIdx, setDownloadedIdx] = useState<number | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);

  /** The full size copies on the export stage; PNGs come from these, never from the on screen preview. */
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  /** Whether the chosen call to action line sits on the Follow for more slide and in the caption. Off by default. */
  const [ctaOn, setCtaOn] = useState(false);
  const cta = effectiveCta(ctaOn, result?.callToAction ?? "");

  const handleGenerate = useCallback(async () => {
    if (!selection) {
      setError("Pick a topic first.");
      return;
    }
    setLoading(true);
    setError("");
    setSaved(false);
    setResult(null);
    setDeck([]);
    try {
      const res = await generateCarousel({ data: { topic: selection.topic, fact: selection.fact, painPoint: selection.painPoint, tone, series } });
      if (!res) {
        setError("The carousel tool could not reach the AI service right now. Please check that the API key is set and try again.");
        return;
      }
      setResult(res);
      setDeck(buildEditableDeck({ ...res, callToAction: ctaOn ? res.callToAction : "", ctaHeading: "" }, "end"));
      setEditingIdx(null);
    } catch {
      setError("Could not make the carousel. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [selection, tone, series, ctaOn]);

  const selectCaption = useCallback(
    (caption: string) => {
      if (!result) return;
      setResult({ ...result, caption });
      setSaved(false);
    },
    [result],
  );

  /** Pick a call to action: the caption and the Follow for more slide follow. */
  const selectCta = useCallback(
    (line: string) => {
      if (!result) return;
      setResult({ ...result, callToAction: line });
      setDeck((d) => applyCtaSlides(d, "end", { heading: "", body: ctaOn ? line : "" }));
      setSaved(false);
    },
    [result, ctaOn],
  );

  const toggleCta = useCallback(
    (on: boolean) => {
      setCtaOn(on);
      if (result) setDeck((d) => applyCtaSlides(d, "end", { heading: "", body: on ? result.callToAction : "" }));
      setSaved(false);
    },
    [result],
  );

  const handleDownloadSlide = useCallback(
    async (idx: number) => {
      const ref = exportRefs.current[idx];
      if (!ref || !result) return;
      try {
        await downloadSlidePng(ref, slugify(result.title), String(idx + 1));
        setDownloadedIdx(idx);
        setTimeout(() => setDownloadedIdx(null), 2000);
      } catch {
        setError("Could not download that slide. Please try again.");
      }
    },
    [result],
  );

  const handleDownloadAll = useCallback(async () => {
    if (!result) return;
    setDownloadingAll(true);
    setDownloadProgress(0);
    setError("");
    try {
      const slides = exportRefs.current
        .slice(0, deck.length)
        .map((ref, i) => (ref ? { el: ref as HTMLElement, label: String(i + 1) } : null))
        .filter((x): x is { el: HTMLElement; label: string } => x !== null);
      await downloadAllSlidesZip(slugify(result.title), slides, (done) => setDownloadProgress(done));
    } catch {
      setError("Could not package the slides into a zip. Please try again.");
    } finally {
      setDownloadingAll(false);
      setDownloadProgress(null);
    }
  }, [result, deck.length]);

  const handleDownloadText = useCallback(() => {
    if (!result) return;
    downloadCarouselText(`carousel-${slugify(result.title)}.txt`, buildCarouselText(result.title, result.topic, result.tone, result.caption, cta, result.hashtags || [], deck, result.painPoint));
  }, [result, deck, cta]);

  const handleSave = useCallback(async () => {
    if (!result) return;
    setSaving(true);
    setError("");
    try {
      const res = await saveCarousel({ data: { ...result, callToAction: cta, deck } });
      if (!res.ok) {
        setError(res.error || "Could not save the carousel.");
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError("Could not save the carousel.");
    } finally {
      setSaving(false);
    }
  }, [result, deck, cta]);

  // ── Editor state helpers ─────────────────────────────────────────

  const selectBackground = useCallback((idx: number, bgId: string, image?: string) => {
    setDeck((d) => d.map((s, i) => (i === idx ? { ...s, background: bgId, backgroundImage: image ?? undefined } : s)));
  }, []);
  const uploadBackground = useCallback(
    (idx: number, image: string) => selectBackground(idx, `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, image),
    [selectBackground],
  );
  const updateElement = useCallback((slideIdx: number, elId: string, patch: Partial<SlideElement>) => {
    setDeck((d) => d.map((s, i) => (i === slideIdx ? { ...s, elements: s.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)) } : s)));
  }, []);
  const addCustom = useCallback((slideIdx: number) => {
    const element = makeElement("custom", "Type something new", "center", "middle");
    setDeck((d) => d.map((s, i) => (i === slideIdx ? { ...s, elements: [...s.elements, element] } : s)));
  }, []);
  const removeElement = useCallback((slideIdx: number, elId: string) => {
    setDeck((d) => d.map((s, i) => (i === slideIdx ? { ...s, elements: s.elements.filter((e) => e.id !== elId) } : s)));
  }, []);
  const colorAll = useCallback((idx: number, color: string | undefined) => {
    setDeck((d) => d.map((s, i) => (i === idx ? { ...s, elements: s.elements.map((e) => ({ ...e, color })) } : s)));
  }, []);
  const colorAllSlides = useCallback((color: string | undefined) => {
    setDeck((d) => d.map((s) => ({ ...s, elements: s.elements.map((e) => ({ ...e, color })) })));
  }, []);
  const applyLookToAll = useCallback((look: SlideLook) => {
    setDeck((d) => d.map((s) => ({ ...s, ...look })));
  }, []);
  const selectBorder = useCallback((idx: number, id: SlideBorderId | undefined) => {
    setDeck((d) => d.map((s, i) => (i === idx ? { ...s, border: id } : s)));
  }, []);
  const toggleEdit = useCallback((idx: number) => {
    setEditingIdx((prev) => {
      const next = prev === idx ? null : idx;
      if (next !== null) setTimeout(() => slideRefs.current[idx]?.scrollIntoView({ block: "start", behavior: "smooth" }), 0);
      return next;
    });
  }, []);

  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className={h2}>Step 3: Series</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Series">
          {SERIES.map((s) => (
            <button key={s.id} type="button" onClick={() => setSeries(s.id)} aria-pressed={series === s.id} title={s.structure} className={`px-3 py-1.5 rounded-full border text-xs transition-all ${series === s.id ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold" : "bg-[#162235] text-[#e8e4da] border-[#24364f] hover:border-[#c8a24b]/60"}`} data-series={s.id}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-[#6b7686] text-xs">{SERIES.find((s) => s.id === series)?.structure} The slides follow that order.</p>
      </section>

      <section className={card}>
        <h2 className={h2}>Step 4: Make the carousel</h2>
        {selection ? (
          <p className="text-center text-[#6b7686] text-xs">
            🏷️ {selection.topic} · 🎯 “{selection.painPoint || "no pain point chosen"}” · Tone: {tone} · {seriesLabel(series)}
          </p>
        ) : (
          <p className="text-center text-[#6b7686] text-xs">Pick a topic and a pain point above to get started.</p>
        )}
        <div className="flex justify-center">
          <button type="button" onClick={handleGenerate} disabled={loading || !selection} className="px-8 py-4 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] disabled:bg-[#24364f] disabled:text-[#6b7686] text-[#0d1520] font-bold text-lg shadow-xl shadow-[#c8a24b]/20 transition-all font-display tracking-wide" data-make-carousel>
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-5 h-5 border-3 border-[#0d1520] border-t-transparent rounded-full animate-spin" />
                Writing the slides...
              </span>
            ) : (
              "Make the carousel"
            )}
          </button>
        </div>

        {error && <div className="text-center p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm">{error}</div>}

        {result && (
          <div className="p-5 rounded-xl border border-[#c8a24b]/30 bg-[#0d1520]/60 text-[#e8e4da] space-y-4" data-carousel-result>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-display text-[#c8a24b] text-xl">{result.title}</h3>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button type="button" onClick={handleSave} disabled={saving} className={btn} data-save-carousel>
                  {saving ? "Saving..." : saved ? "✅ Saved" : "💾 Save carousel"}
                </button>
                <button type="button" onClick={handleDownloadAll} disabled={downloadingAll} className={btn} data-export-zip>
                  {downloadingAll ? `⏳ Exporting ${downloadProgress ?? 0} of ${deck.length}...` : "⬇️ Export all slides (zip of PNGs)"}
                </button>
                <button type="button" onClick={handleDownloadText} className={btn}>
                  📄 Text
                </button>
              </div>
            </div>

            <p className="text-[#9aa3b2] text-xs flex flex-wrap gap-x-2 gap-y-1 items-center">
              <span className="px-2 py-0.5 rounded bg-[#c8a24b]/15 text-[#c8a24b]">{seriesLabel(result.series)}</span>
              <span>🏷️ {result.topic}</span>
              <span>🎯 {result.painPoint || "no pain point"}</span>
              <span>Tone: {result.tone}</span>
              <span>{deck.length} slides · 1080 × 1080</span>
            </p>

            {/* Slide deck + editor (extra room at the bottom while the docked editor is open) */}
            <div className={`space-y-5 ${editingIdx !== null ? "pb-[48vh]" : ""}`}>
              <p className="text-[#c8a24b] font-bold text-sm">✏️ Tap any slide to edit it</p>
              {deck.map((slide, idx) => {
                const isSelected = typeof editingIdx === "number" && editingIdx === idx;
                return (
                  <div key={idx} className="space-y-2" data-slide-index={idx}>
                    <EditableSlideCard
                      slide={slide}
                      refEl={(el) => {
                        slideRefs.current[idx] = el;
                      }}
                      onClick={() => toggleEdit(idx)}
                      onMoveElement={(elId, offsetX, offsetY) => updateElement(idx, elId, { offsetX, offsetY })}
                      className={isSelected ? "ring-2 ring-[#c8a24b] cursor-pointer" : "cursor-pointer opacity-95 hover:opacity-100"}
                    />
                    <div className="flex justify-center gap-2 flex-wrap">
                      <button type="button" onClick={() => toggleEdit(idx)} className={`shrink-0 px-3 py-1.5 rounded-lg border transition-all text-xs ${isSelected ? "bg-[#c8a24b] border-[#c8a24b] text-[#0d1520] font-bold" : "bg-[#162235] border-[#24364f] text-[#e8e4da] hover:border-[#c8a24b]/60"}`}>
                        {isSelected ? "✅ Done" : "✏️ Edit"}
                      </button>
                      <button type="button" onClick={() => handleDownloadSlide(idx)} className={smallBtn} data-export-slide={idx}>
                        {downloadedIdx === idx ? "✅ Downloaded" : `⬇️ PNG slide ${idx + 1}`}
                      </button>
                    </div>
                    {isSelected && (
                      <SlideEditorPanel
                        slide={slide}
                        slideNumber={idx + 1}
                        slideCount={deck.length}
                        customBackgrounds={collectCustomBackgrounds(deck)}
                        onClose={() => setEditingIdx(null)}
                        onSelectBackground={(bgId, image) => selectBackground(idx, bgId, image)}
                        onUploadBackground={(image) => uploadBackground(idx, image)}
                        onUpdateElement={(elId, patch) => updateElement(idx, elId, patch)}
                        onAddCustom={() => addCustom(idx)}
                        onRemoveElement={(elId) => removeElement(idx, elId)}
                        onSelectBorder={(id) => selectBorder(idx, id)}
                        onApplyLookToAll={applyLookToAll}
                        onColorAll={(color) => colorAll(idx, color)}
                        onColorAllSlides={colorAllSlides}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <CtaPanel
              options={result.callToActions || []}
              value={result.callToAction}
              on={ctaOn}
              onSelect={selectCta}
              onToggle={toggleCta}
              onError={setError}
              note="Off by default. When on, the line goes on the Follow for more slide and in the caption."
            />

            <CaptionHashtagPanel captions={result.captions} caption={result.caption} onSelectCaption={selectCaption} hashtags={result.hashtags || []} onError={setError} ctaLine={cta} />

            <PostingKitPanel source={{ title: result.title, caption: result.caption, callToAction: cta, hashtags: result.hashtags || [] }} onError={setError} />

            <div className="flex justify-center">
              <button type="button" onClick={handleGenerate} disabled={loading} className="px-6 py-3 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-sm disabled:opacity-50">
                {loading ? "Making a fresh take..." : "↻ Make it again"}
              </button>
            </div>

            {/* Full size copies for the 1080 by 1080 export. Offscreen, never visible. */}
            <ExportStage>
              {deck.map((slide, idx) => (
                <EditableSlideCard
                  key={`export-${idx}`}
                  slide={slide}
                  refEl={(el) => {
                    exportRefs.current[idx] = el;
                  }}
                />
              ))}
            </ExportStage>
          </div>
        )}
      </section>
    </div>
  );
}
