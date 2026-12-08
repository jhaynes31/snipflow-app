import { useCallback, useEffect, useState } from "react";
import type { ScriptPart, ScriptResult } from "~/server/scriptGenerator";
import { generateScript, regenerateHooks, regenerateSection, saveScript } from "~/server/scriptGenerator";
import type { TopicSelection } from "~/server/topics";
import { HOOK_TYPE_LABELS, buildScriptText, downloadScript, slugify } from "~/lib/scriptUtils";
import { LENGTHS, SCRIPT_LINES, SERIES, VIDEO_FORMATS, composeFullScript, estimateSeconds, formatLabel, formatRunTime, prompterParts, seriesLabel, withinTarget, type LengthId, type SeriesId, type VideoFormatId } from "~/lib/scriptFormats";
import CaptionHashtagPanel from "~/components/generator/CaptionHashtagPanel";
import CtaPanel from "~/components/generator/CtaPanel";
import { effectiveCta } from "~/lib/cta";
import Prompter from "~/components/prompter/Prompter";
import RecordThisButton from "~/components/studio/RecordThisButton";
import type { StudioHandoff } from "~/lib/studio";
import BrollPlanner from "~/components/BrollPlanner";

// Hook mechanism picker options. Value is canonical and stored in the DB.
const HOOK_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "direct_callout", label: "Direct callout", hint: "Name the exact person or situation" },
  { value: "curiosity_gap", label: "Curiosity gap", hint: "Surprising fact, withhold the why" },
  { value: "contrarian", label: "Contrarian", hint: "State what everyone gets wrong" },
  { value: "number_specific", label: "Number specific", hint: "Lead with a number or timeframe" },
  { value: "mix", label: "Mix", hint: "Let the tool pick the best fit" },
];

const card = "rounded-xl border border-[#24364f] bg-[#111a28] p-5 space-y-4";
const h2 = "font-display text-[#c8a24b] text-lg";
const chip = (on: boolean) =>
  `text-left p-3 rounded-lg border text-sm transition-all ${on ? "border-[#c8a24b] bg-[#c8a24b]/15 text-[#c8a24b]" : "border-[#24364f] bg-[#0d1520]/40 text-[#9aa3b2] hover:border-[#c8a24b]/60 hover:text-[#e8e4da]"}`;
const smallBtn = "shrink-0 px-3 py-1.5 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-xs";
const goldBtn = "shrink-0 px-3 py-1.5 rounded-lg bg-[#c8a24b]/20 border border-[#c8a24b]/50 text-[#c8a24b] hover:bg-[#c8a24b]/30 transition-all text-xs disabled:opacity-50";

/**
 * Script tool. Topic, pain point, and tone come from the shared picker in
 * the parent; this component owns the format, series, length, hook aim,
 * and the generated package. Every script runs hook, then John's opener,
 * then the body, then his sign off.
 */
export default function ScriptGenerator({
  selection,
  tone,
  onResult,
  showPlanner = true,
}: {
  selection: TopicSelection | null;
  tone: string;
  /** The b roll tab listens here and pulls footage for whatever script is on screen. */
  onResult?: (result: ScriptResult | null) => void;
  /** Hide the optional Step 6 shot list (the b roll tab shows footage instead). */
  showPlanner?: boolean;
}) {
  const [format, setFormat] = useState<VideoFormatId>("talking");
  const [series, setSeries] = useState<SeriesId>("nobody_told_you");
  const [length, setLength] = useState<LengthId>("medium");
  const [viewerQuestion, setViewerQuestion] = useState("");
  const [hookType, setHookType] = useState("direct_callout");
  const [targetViewer, setTargetViewer] = useState("");
  const [payoff, setPayoff] = useState("");
  const [result, setResult] = useState<ScriptResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [hooksLoading, setHooksLoading] = useState(false);
  /** Which single section is being rewritten, if any. */
  const [sectionLoading, setSectionLoading] = useState<ScriptPart | "">("");
  /** The prompter overlay. "script" prompts the finished package; "paste" opens it empty. */
  const [prompter, setPrompter] = useState<"" | "script" | "paste">("");
  /** Whether the call to action is spoken before the sign off. Off by default: the channel is not selling yet. */
  const [ctaOn, setCtaOn] = useState(false);
  /** The call to action that actually ships: the chosen option, or nothing. */
  const cta = effectiveCta(ctaOn, result?.callToAction ?? "");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [hookCopied, setHookCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  /** saved_scripts.id once this package is saved, so the b roll plan can point at it. */
  const [savedId, setSavedId] = useState<number | undefined>(undefined);
  useEffect(() => {
    onResult?.(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  /** The spoken script as it stands: the chosen hook, the fixed lines, the body, and the call to action when it is on. */
  const fullScript = result ? composeFullScript({ hook: result.hook, body: result.scriptBody, callToAction: cta }) : "";
  const seconds = result ? (result.format === "freeflow" ? result.runTimeSeconds : estimateSeconds(fullScript)) : 0;

  const textParts = useCallback(
    (r: ScriptResult) => ({
      title: r.title,
      topic: r.topic,
      tone: r.tone,
      hookType: r.hookType,
      targetViewer: r.targetViewer,
      painPoint: r.painPoint,
      format: formatLabel(r.format),
      series: seriesLabel(r.series),
      runTime: formatRunTime(r.format === "freeflow" ? r.runTimeSeconds : estimateSeconds(composeFullScript({ hook: r.hook, body: r.scriptBody, callToAction: effectiveCta(ctaOn, r.callToAction) }))),
      hook: r.hook,
      script: composeFullScript({ hook: r.hook, body: r.scriptBody, callToAction: effectiveCta(ctaOn, r.callToAction) }),
      callToAction: effectiveCta(ctaOn, r.callToAction),
      caption: r.caption,
      hashtags: r.hashtags || [],
    }),
    [ctaOn],
  );

  const handleGenerate = useCallback(async () => {
    if (!selection) {
      setError("Pick a topic first.");
      return;
    }
    setLoading(true);
    setError("");
    setCopied(false);
    setHookCopied(false);
    setSaved(false);
    setSavedId(undefined);
    try {
      const res = await generateScript({
        data: {
          topic: selection.topic,
          fact: selection.fact,
          painPoint: selection.painPoint,
          tone,
          hookType,
          targetViewer,
          payoff,
          format,
          series,
          length,
          viewerQuestion: series === "ask_john" ? viewerQuestion : "",
        },
      });
      if (!res) {
        setError("The script tool could not reach the AI service right now. Please check that the API key is set and try again.");
        return;
      }
      setResult(res);
    } catch {
      setError("Could not make the script. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [selection, tone, hookType, targetViewer, payoff, format, series, length, viewerQuestion]);

  /** Rewrite only the hooks; body, call to action, captions, hashtags stay. */
  const handleRegenerateHooks = useCallback(async () => {
    if (!result) return;
    setHooksLoading(true);
    setError("");
    try {
      const hooks = await regenerateHooks({
        data: {
          topic: result.topic,
          fact: result.fact,
          painPoint: result.painPoint,
          tone: result.tone,
          hookType,
          targetViewer: result.targetViewer,
          payoff: result.payoff,
          series: result.series,
          viewerQuestion: result.viewerQuestion,
          title: result.title,
          scriptBody: result.scriptBody,
          previousHooks: result.hooks.map((h) => h.text),
        },
      });
      if (!hooks || hooks.length === 0) {
        setError("Could not write new hooks right now. The script is unchanged.");
        return;
      }
      const first = hooks[0];
      setResult({ ...result, hooks, hook: first.text, hookType: first.hookType || result.hookType, script: composeFullScript({ hook: first.text, body: result.scriptBody }) });
      setSaved(false);
    } catch {
      setError("Could not write new hooks right now. The script is unchanged.");
    } finally {
      setHooksLoading(false);
    }
  }, [result, hookType]);

  /** Rewrite ONE section; every other part of the package stays exactly as it is. */
  const handleRegenerateSection = useCallback(
    async (part: ScriptPart) => {
      if (!result) return;
      setSectionLoading(part);
      setError("");
      try {
        const patch = await regenerateSection({ data: { part, result } });
        if (!patch) {
          setError(`Could not make a new ${SECTION_LABEL[part]} right now. Nothing was changed.`);
          return;
        }
        setResult({ ...result, ...patch });
        setSaved(false);
      } catch {
        setError(`Could not make a new ${SECTION_LABEL[part]} right now. Nothing was changed.`);
      } finally {
        setSectionLoading("");
      }
    },
    [result],
  );

  const selectHook = useCallback(
    (idx: number) => {
      if (!result) return;
      const opt = result.hooks[idx];
      if (!opt) return;
      setResult({ ...result, hook: opt.text, hookType: opt.hookType || result.hookType, script: composeFullScript({ hook: opt.text, body: result.scriptBody }) });
      setSaved(false);
    },
    [result],
  );

  const selectCaption = useCallback(
    (caption: string) => {
      if (!result) return;
      setResult({ ...result, caption });
      setSaved(false);
    },
    [result],
  );

  const selectCta = useCallback(
    (callToAction: string) => {
      if (!result) return;
      setResult({ ...result, callToAction });
      setSaved(false);
    },
    [result],
  );

  const copyToClipboard = useCallback(async (text: string, setter: (v: boolean) => void) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }, []);

  const handleCopyAll = useCallback(async () => {
    if (!result) return;
    await copyToClipboard(buildScriptText(textParts(result)), setCopied);
  }, [result, copyToClipboard, textParts]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    downloadScript(`script-${slugify(result.title)}.txt`, buildScriptText(textParts(result)));
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  }, [result, textParts]);

  const handleSave = useCallback(async () => {
    if (!result) return;
    setSaving(true);
    setError("");
    try {
      const res = await saveScript({ data: { ...result, callToAction: cta } });
      if (!res.ok) {
        setError(res.error || "Could not save the script.");
        return;
      }
      setSaved(true);
      setSavedId(res.id);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError("Could not save the script.");
    } finally {
      setSaving(false);
    }
  }, [result, cta]);

  /** The saved id, saving the package first if John has not yet (the Studio needs one). */
  const ensureSavedId = useCallback(async (): Promise<number | undefined> => {
    if (!result) return undefined;
    if (savedId) return savedId;
    const res = await saveScript({ data: { ...result, callToAction: cta } });
    if (!res.ok || !res.id) {
      setError(res.error || "Could not save the script.");
      return undefined;
    }
    setSavedId(res.id);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    return res.id;
  }, [result, savedId, cta]);

  /** Everything the Studio needs: the chosen hook, the opener plus body, and the sign off. */
  const studioHandoff = useCallback(async (): Promise<StudioHandoff | null> => {
    if (!result) return null;
    const id = await ensureSavedId();
    if (!id) return null;
    const parts = prompterParts({ hook: result.hook, body: result.scriptBody, callToAction: cta });
    return { source: "script", recruiting: false, title: result.title, topic: result.topic, painPoint: result.painPoint, tone: result.tone, script: parts, scriptId: id };
  }, [result, ensureSavedId, cta]);

  const askJohn = series === "ask_john";

  return (
    <div className="space-y-6">
      {/* Format, series, length */}
      <section className={card}>
        <h2 className={h2}>Step 3: Format, series, and length</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="group" aria-label="Video format">
          {VIDEO_FORMATS.map((f) => (
            <button key={f.id} type="button" onClick={() => setFormat(f.id)} aria-pressed={format === f.id} className={chip(format === f.id)} data-format={f.id}>
              <span className="font-bold block">{format === f.id ? "✅ " : ""}{f.label}</span>
              <span className="text-xs text-[#808090] block mt-0.5">{f.blurb}</span>
            </button>
          ))}
        </div>
        <div>
          <p className="text-[#9aa3b2] text-xs mb-1">Series</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Series">
            {SERIES.map((s) => (
              <button key={s.id} type="button" onClick={() => setSeries(s.id)} aria-pressed={series === s.id} title={s.structure} className={`px-3 py-1.5 rounded-full border text-xs transition-all ${series === s.id ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold" : "bg-[#162235] text-[#e8e4da] border-[#24364f] hover:border-[#c8a24b]/60"}`} data-series={s.id}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="text-[#6b7686] text-xs mt-1">{SERIES.find((s) => s.id === series)?.structure}</p>
        </div>
        {askJohn && (
          <div>
            <label htmlFor="viewerQuestion" className="text-[#9aa3b2] text-xs block mb-1">The viewer's question, in their words</label>
            <textarea id="viewerQuestion" value={viewerQuestion} onChange={(e) => setViewerQuestion(e.target.value)} rows={2} placeholder="Paste the comment here" className="w-full px-3 py-2 rounded-lg bg-[#0d1520]/60 border border-[#24364f] text-[#e8e4da] placeholder-[#6b7686] text-sm resize-none focus:outline-none focus:border-[#c8a24b]/60" data-viewer-question />
          </div>
        )}
        <div>
          <p className="text-[#9aa3b2] text-xs mb-1">Length</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Length">
            {LENGTHS.map((l) => (
              <button key={l.id} type="button" onClick={() => setLength(l.id)} aria-pressed={length === l.id} className={`px-3 py-1.5 rounded-full border text-xs transition-all ${length === l.id ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold" : "bg-[#162235] text-[#e8e4da] border-[#24364f] hover:border-[#c8a24b]/60"}`} data-length={l.id}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Aim the hook */}
      <section className={card}>
        <h2 className={h2}>Step 4: Aim the hook</h2>
        <p className="text-[#9aa3b2] text-sm">Pick the mechanism for the lead hook, then aim it at the exact viewer. You get three hook options back, each a different mechanism, short and specific.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {HOOK_OPTIONS.map((opt) => (
            <button key={opt.value} type="button" onClick={() => setHookType(opt.value)} aria-pressed={hookType === opt.value} className={chip(hookType === opt.value)}>
              <span className="font-bold block">{hookType === opt.value ? "✅ " : ""}{opt.label}</span>
              <span className="text-xs text-[#808090] block mt-0.5">{opt.hint}</span>
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="targetViewer" className="text-[#9aa3b2] text-xs block mb-1">Who is this hook for? (optional, one sentence)</label>
          <input id="targetViewer" type="text" value={targetViewer} onChange={(e) => setTargetViewer(e.target.value)} placeholder="someone who just got their first real paycheck" className="w-full px-3 py-2 rounded-lg bg-[#0d1520]/60 border border-[#24364f] text-[#e8e4da] placeholder-[#6b7686] text-sm focus:outline-none focus:border-[#c8a24b]/60" />
        </div>
        <div>
          <label htmlFor="payoff" className="text-[#9aa3b2] text-xs block mb-1">What the video will deliver (optional, internal only, never shown in the hook)</label>
          <input id="payoff" type="text" value={payoff} onChange={(e) => setPayoff(e.target.value)} placeholder="show what each line on a pay stub means" className="w-full px-3 py-2 rounded-lg bg-[#0d1520]/60 border border-[#24364f] text-[#e8e4da] placeholder-[#6b7686] text-sm focus:outline-none focus:border-[#c8a24b]/60" />
        </div>
      </section>

      {/* Make it */}
      <section className={card}>
        <h2 className={h2}>Step 5: Make the script</h2>
        {selection ? (
          <p className="text-center text-[#6b7686] text-xs">
            🏷️ {selection.topic} · 🎯 “{selection.painPoint || "no pain point chosen"}” · Tone: {tone} · {formatLabel(format)} · {seriesLabel(series)}
          </p>
        ) : (
          <p className="text-center text-[#6b7686] text-xs">Pick a topic and a pain point above to get started.</p>
        )}
        <p className="text-center text-[11px] text-[#6b7686]">
          Have your own words? <button type="button" onClick={() => setPrompter("paste")} className="underline hover:text-[#c8a24b]" data-perform-paste>Open the prompter and paste them</button>.
        </p>
        <div className="flex justify-center">
          <button type="button" onClick={handleGenerate} disabled={loading || !selection} className="px-8 py-4 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] disabled:bg-[#24364f] disabled:text-[#6b7686] text-[#0d1520] font-bold text-lg shadow-xl shadow-[#c8a24b]/20 transition-all font-display tracking-wide" data-make-script>
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-5 h-5 border-3 border-[#0d1520] border-t-transparent rounded-full animate-spin" />
                Writing...
              </span>
            ) : (
              "Make the script, hooks, captions, and hashtags"
            )}
          </button>
        </div>

        {error && <div className="text-center p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm">{error}</div>}

        {result && (
          <div className="p-5 rounded-xl border border-[#c8a24b]/30 bg-[#0d1520]/60 text-[#e8e4da] space-y-4" data-script-result>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-display text-[#c8a24b] text-xl" data-script-title>{result.title}</h3>
                <RegenButton part="title" label="title" loading={sectionLoading} busy={loading || hooksLoading} onClick={handleRegenerateSection} />
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button type="button" onClick={() => setPrompter("script")} className="px-4 py-2 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold transition-all text-sm" data-perform>
                  🎥 Prompter
                </button>
                <RecordThisButton handoff={studioHandoff} onError={setError} />
                <button type="button" onClick={handleSave} disabled={saving} className="shrink-0 px-4 py-2 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:border-[#c8a24b]/60 transition-all text-sm disabled:opacity-50" data-save-script>
                  {saving ? "Saving..." : saved ? "✅ Saved" : "💾 Save script"}
                </button>
                <button type="button" onClick={handleCopyAll} className="shrink-0 px-4 py-2 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-sm">
                  {copied ? "✅ Copied" : "📋 Copy all"}
                </button>
                <button type="button" onClick={handleDownload} className="shrink-0 px-4 py-2 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-sm">
                  {downloaded ? "✅ Downloaded" : "⬇️ Download"}
                </button>
              </div>
            </div>

            <p className="text-[#9aa3b2] text-xs flex flex-wrap gap-x-2 gap-y-1 items-center" data-script-meta>
              <span className="px-2 py-0.5 rounded bg-[#2f8f5b]/20 text-[#7fd08a]" data-script-format>{formatLabel(result.format)}</span>
              <span className="px-2 py-0.5 rounded bg-[#c8a24b]/15 text-[#c8a24b]" data-script-series>{seriesLabel(result.series)}</span>
              <span className={`px-2 py-0.5 rounded ${withinTarget(seconds) ? "bg-[#2f8f5b]/20 text-[#7fd08a]" : "bg-red-900/30 text-red-300"}`} data-run-time title="At about 150 spoken words a minute">
                ⏱ {formatRunTime(seconds)}{result.format === "freeflow" ? " (target)" : ""}{withinTarget(seconds) ? "" : " · outside the 1 to 3 minute target"}
              </span>
              <span>🏷️ {result.topic}</span>
              <span>🎯 {result.painPoint || "no pain point"}</span>
              <span>Tone: {result.tone}</span>
              {result.hookType ? <span>Hook: {HOOK_TYPE_LABELS[result.hookType] ?? result.hookType}</span> : null}
            </p>

            {/* The whole script as John will say it: hook, opener, body, call to action if on, sign off. */}
            <div className="p-4 rounded-lg border border-[#2f8f5b]/50 bg-[#0d1520]/70 space-y-2" data-full-script>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[#7fd08a] font-bold text-sm">Your script, start to finish</p>
                <button type="button" onClick={() => copyToClipboard(fullScript, setScriptCopied)} className={smallBtn} data-copy-script>
                  {scriptCopied ? "✅ Copied" : "📋 Copy the script"}
                </button>
              </div>
              <p className="text-[#e8e4da] leading-relaxed text-base whitespace-pre-wrap font-display" data-full-script-text>{fullScript}</p>
              <p className="text-[#6b7686] text-xs">The hook, the opener, {cta ? "the call to action, " : ""}and the sign off are already in. Pick a different hook or change a piece below and this updates.</p>
            </div>

            <p className="text-[#9aa3b2] text-xs uppercase tracking-wider pt-2">Change a piece</p>

            {/* Hook options */}
            <div className="p-4 rounded-lg border border-[#c8a24b]/30 bg-[#162235]/40 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[#c8a24b] font-bold text-sm">1. Hook (pick the one that opens the video)</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => copyToClipboard(result.hook, setHookCopied)} className={smallBtn}>
                    {hookCopied ? "✅ Copied" : "📋 Copy hook"}
                  </button>
                  <button type="button" onClick={handleRegenerateHooks} disabled={hooksLoading || loading} className={goldBtn} data-regen-hooks>
                    {hooksLoading ? "Writing new hooks..." : "↻ Regenerate hooks"}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {result.hooks.map((opt, idx) => {
                  const selected = opt.text === result.hook;
                  return (
                    <button key={`${idx}-${opt.text.slice(0, 20)}`} type="button" onClick={() => selectHook(idx)} aria-pressed={selected} data-hook-option className={`w-full text-left p-3 rounded-lg border transition-all ${selected ? "border-[#c8a24b] bg-[#c8a24b]/10" : "border-[#24364f] bg-[#0d1520]/40 hover:border-[#c8a24b]/60"}`}>
                      <span className="block text-[10px] uppercase tracking-wider text-[#c8a24b]">
                        {selected ? "✅ " : ""}Option {idx + 1}{opt.hookType ? ` · ${HOOK_TYPE_LABELS[opt.hookType] ?? opt.hookType}` : ""}
                      </span>
                      <span className="block text-[#e8e4da] leading-relaxed text-base font-display mt-0.5">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[#6b7686] text-xs">Regenerate hooks rewrites these three and leaves everything else untouched.</p>
            </div>

            {/* Opener (fixed) */}
            <FixedLine step="2. Opener" text={SCRIPT_LINES.opener} />

            {/* Body, per format */}
            <div className="p-4 rounded-lg border border-[#24364f] bg-[#111a28] space-y-2" data-script-body>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[#c8a24b] font-bold text-sm">3. Body · {formatLabel(result.format)}</p>
                <RegenButton part="script" label="body" loading={sectionLoading} busy={loading || hooksLoading} onClick={handleRegenerateSection} />
              </div>
              {result.format === "overlay" && result.voiceover.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-[#9aa3b2]">
                        <th className="py-1 pr-3">Say (voiceover)</th>
                        <th className="py-1 pr-3">On screen</th>
                        <th className="py-1">Show (b roll)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.voiceover.map((l, i) => (
                        <tr key={i} className="border-t border-[#24364f]/60 align-top">
                          <td className="py-2 pr-3 text-[#e8e4da] leading-relaxed">{l.say}</td>
                          <td className="py-2 pr-3 text-[#c8a24b] font-display">{l.onScreen}</td>
                          <td className="py-2 text-[#9aa3b2]">{l.broll}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : result.format === "freeflow" && result.outline.length > 0 ? (
                <ol className="list-decimal pl-5 space-y-2">
                  {result.outline.map((pt, i) => (
                    <li key={i} className="text-[#e8e4da] leading-relaxed text-base">{pt}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-[#e8e4da] leading-relaxed text-base whitespace-pre-wrap" data-script-text>{result.scriptBody}</p>
              )}
              <p className="text-[#6b7686] text-xs">Regenerate body keeps the hook, the opener, and the sign off, and rewrites only what is in between.</p>
            </div>

            {/* Call to action: optional, spoken before the sign off */}
            <CtaPanel
              options={result.callToActions || []}
              value={result.callToAction}
              on={ctaOn}
              onSelect={selectCta}
              onToggle={(on) => {
                setCtaOn(on);
                setSaved(false);
              }}
              onError={setError}
              onRegenerate={() => handleRegenerateSection("callToAction")}
              regenerating={sectionLoading === "callToAction"}
              regenerateDisabled={loading || hooksLoading || (sectionLoading !== "" && sectionLoading !== "callToAction")}
              note="Off by default. When on, it is spoken right before the sign off and added to the caption."
            />

            {/* Sign off (fixed) */}
            <FixedLine step="4. Sign off" text={SCRIPT_LINES.signoff} />

            <CaptionHashtagPanel
              captions={result.captions}
              caption={result.caption}
              onSelectCaption={selectCaption}
              hashtags={result.hashtags || []}
              onError={setError}
              ctaLine={cta}
              onRegenerateCaptions={() => handleRegenerateSection("captions")}
              onRegenerateHashtags={() => handleRegenerateSection("hashtags")}
              regenerating={sectionLoading === "captions" ? "captions" : sectionLoading === "hashtags" ? "hashtags" : ""}
              regenerateDisabled={loading || hooksLoading || (sectionLoading !== "" && sectionLoading !== "captions" && sectionLoading !== "hashtags")}
            />

            <div className="flex justify-center">
              <button type="button" onClick={handleGenerate} disabled={loading || hooksLoading || sectionLoading !== ""} className="px-6 py-3 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-sm disabled:opacity-50">
                {loading ? "Making a fresh take..." : "↻ Make it all again"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Plan the b roll: follows the finished script, never changes it. */}
      {showPlanner && (
        <BrollPlanner
          heading="Step 6: Plan the b roll"
          source={
            result
              ? {
                  scriptId: savedId,
                  title: result.title,
                  topic: result.topic,
                  fact: result.fact,
                  painPoint: result.painPoint,
                  tone: result.tone,
                  hook: result.hook,
                  script: fullScript,
                  callToAction: cta,
                }
              : null
          }
        />
      )}
      {prompter && (
        <Prompter
          parts={prompter === "script" && result ? prompterParts({ hook: result.hook, body: result.scriptBody, callToAction: cta }) : null}
          scriptId={prompter === "script" ? savedId : undefined}
          title={prompter === "script" ? result?.title : undefined}
          onClose={() => setPrompter("")}
        />
      )}
    </div>
  );
}

/** The opener and the sign off: fixed lines from the brand file, shown in place so the script reads top to bottom. */
function FixedLine({ step, text }: { step: string; text: string }) {
  return (
    <div className="p-3 rounded-lg border border-dashed border-[#24364f] bg-[#0d1520]/40" data-fixed-line>
      <p className="text-[#9aa3b2] text-[11px] uppercase tracking-wider">{step} · fixed, from Settings</p>
      <p className="text-[#e8e4da] font-display text-base mt-0.5">{text}</p>
    </div>
  );
}

const SECTION_LABEL: Record<ScriptPart, string> = { title: "title", script: "body", callToAction: "call to action", captions: "captions", hashtags: "hashtags" };

/** The small per section rewrite button. One section at a time; the rest of the package is untouched. */
function RegenButton({ part, label, loading, busy, onClick }: { part: ScriptPart; label: string; loading: ScriptPart | ""; busy: boolean; onClick: (part: ScriptPart) => void }) {
  const mine = loading === part;
  return (
    <button type="button" onClick={() => onClick(part)} disabled={busy || (loading !== "" && !mine)} className={goldBtn} aria-label={`Regenerate ${label} only`} data-regen={part}>
      {mine ? "Working..." : `↻ Regenerate ${label}`}
    </button>
  );
}
