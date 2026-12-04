import { useCallback, useEffect, useState } from "react";
import type { ScriptPart, ScriptResult } from "~/server/scriptGenerator";
import { generateScript, regenerateHooks, regenerateSection, saveScript } from "~/server/scriptGenerator";
import type { TopicSelection } from "~/server/topics";
import {
  HOOK_TYPE_LABELS,
  buildScriptText,
  composeScript,
  downloadScript,
  slugify,
} from "~/lib/scriptUtils";
import CaptionHashtagPanel from "~/components/generator/CaptionHashtagPanel";
import CtaPanel from "~/components/generator/CtaPanel";
import { effectiveCta } from "~/lib/cta";
import Prompter from "~/components/prompter/Prompter";
import RecordThisButton from "~/components/studio/RecordThisButton";
import type { StudioHandoff } from "~/lib/studio";
import BrollPlanner from "~/components/BrollPlanner";

// Hook mechanism picker options. Value is canonical and stored in the DB.
const HOOK_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "direct_callout", label: "Direct Callout", hint: "Name the exact person or situation" },
  { value: "curiosity_gap", label: "Curiosity Gap", hint: "Surprising fact, withhold the why" },
  { value: "contrarian", label: "Contrarian", hint: "State what everyone gets wrong" },
  { value: "number_specific", label: "Number Specific", hint: "Lead with a number or timeframe" },
  { value: "mix", label: "Mix", hint: "Let the generator pick the best fit" },
];

/**
 * Script tool. Topic, pain point, and tone come from the shared
 * picker in the parent; this component owns the hook aim controls and the
 * generated package.
 */
export default function ScriptGenerator({
  selection,
  tone,
  onResult,
  showPlanner = true,
}: {
  selection: TopicSelection | null;
  tone: string;
  /** The B Roll tab listens here and pulls footage for whatever script is on screen. */
  onResult?: (result: ScriptResult | null) => void;
  /** Hide the optional Step 5 shot list (the B Roll tab shows footage instead). */
  showPlanner?: boolean;
}) {
  const [hookType, setHookType] = useState("direct_callout");
  const [targetViewer, setTargetViewer] = useState("");
  const [payoff, setPayoff] = useState("");
  const [result, setResult] = useState<ScriptResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [hooksLoading, setHooksLoading] = useState(false);
  /** Which single section is being rewritten, if any. */
  const [sectionLoading, setSectionLoading] = useState<ScriptPart | "">("");
  /** Step 4: the prompter overlay. "script" prompts the finished package; "paste" opens it empty. */
  const [prompter, setPrompter] = useState<"" | "script" | "paste">("");
  /** Whether the call to action goes out at all. John's choice sticks across tools. */
  const [ctaOn, setCtaOn] = useState(true);
  /** The call to action that actually ships: the chosen option, or nothing. */
  const cta = effectiveCta(ctaOn, result?.callToAction ?? "");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [hookCopied, setHookCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  /** saved_scripts.id once this package is saved, so the b roll plan can point at it. */
  const [savedId, setSavedId] = useState<number | undefined>(undefined);
  useEffect(() => {
    onResult?.(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);


  const textParts = useCallback(
    (r: ScriptResult) => ({
      title: r.title,
      topic: r.topic,
      tone: r.tone,
      hookType: r.hookType,
      targetViewer: r.targetViewer,
      painPoint: r.painPoint,
      hook: r.hook,
      script: r.script,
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
        },
      });
      if (!res) {
        setError(
          "The generator could not reach the AI service right now. Please check that the API key is set and try again.",
        );
        return;
      }
      setResult(res);
    } catch {
      setError("Failed to generate the posting package. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [selection, tone, hookType, targetViewer, payoff]);

  /** Rewrite only the hooks; script, call to action, captions, hashtags stay. */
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
      setResult({
        ...result,
        hooks,
        hook: first.text,
        hookType: first.hookType || result.hookType,
        script: composeScript(first.text, result.scriptBody),
      });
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
      setResult({
        ...result,
        hook: opt.text,
        hookType: opt.hookType || result.hookType,
        script: composeScript(opt.text, result.scriptBody),
      });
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

  const copyToClipboard = useCallback(
    async (text: string, setter: (v: boolean) => void) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setter(true);
        setTimeout(() => setter(false), 2000);
      } catch {
        setError("Could not copy to clipboard.");
      }
    },
    [],
  );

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
        setError(res.error || "Could not save the posting package.");
        return;
      }
      setSaved(true);
      setSavedId(res.id);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError("Could not save the posting package.");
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
      setError(res.error || "Could not save the posting package.");
      return undefined;
    }
    setSavedId(res.id);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    return res.id;
  }, [result, savedId, cta]);

  /** Everything the Studio needs: the chosen hook, the script body, the call to action, and the topic. */
  const studioHandoff = useCallback(async (): Promise<StudioHandoff | null> => {
    if (!result) return null;
    const id = await ensureSavedId();
    if (!id) return null;
    return { source: "script", recruiting: false, title: result.title, topic: result.topic, painPoint: result.painPoint, tone: result.tone, script: { hook: result.hook, body: result.scriptBody, cta }, scriptId: id };
  }, [result, ensureSavedId, cta]);


  return (
    <div className="space-y-6">
      {/* Aim the Hook */}
      <section className="rounded-xl border border-[#406080]/30 bg-[#111a28] p-5 space-y-4">
        <h2 className="font-display text-[#c08020] text-lg">Step 3: Aim the hook</h2>
        <p className="text-[#a0a0a0] text-sm font-display">
          Pick the mechanism for the lead hook, then aim it at the exact viewer.
          You get three hook options back, each a different mechanism, all
          under 12 words with no generic openers.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {HOOK_OPTIONS.map((opt) => {
            const selected = hookType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setHookType(opt.value)}
                aria-pressed={selected}
                className={`text-left p-3 rounded-lg border font-display text-sm transition-all ${
                  selected
                    ? "border-[#c08020] bg-[#c08020]/15 text-[#c08020] shadow-lg shadow-[#c08020]/20"
                    : "border-[#406080]/40 bg-[#0d1520]/40 text-[#a0a0a0] hover:border-[#c08020]/50 hover:text-[#e0e0e0]"
                }`}
              >
                <span className="font-bold block">
                  {selected ? "✅ " : ""}
                  {opt.label}
                </span>
                <span className="text-xs text-[#808090] block mt-0.5">{opt.hint}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="targetViewer" className="text-[#a0a0a0] text-xs font-display block mb-1">
            Who is this hook for? (optional, one sentence)
          </label>
          <input
            id="targetViewer"
            type="text"
            value={targetViewer}
            onChange={(e) => setTargetViewer(e.target.value)}
            placeholder="someone who only has life insurance through their employer"
            className="w-full px-3 py-2 rounded-lg bg-[#0d1520]/60 border border-[#406080]/40 text-[#e0e0e0] placeholder-[#606080] text-sm font-display focus:outline-none focus:border-[#c08020]/50"
          />
        </div>

        <div>
          <label htmlFor="payoff" className="text-[#a0a0a0] text-xs font-display block mb-1">
            What the video will deliver (optional, internal only, never shown in the hook)
          </label>
          <input
            id="payoff"
            type="text"
            value={payoff}
            onChange={(e) => setPayoff(e.target.value)}
            placeholder="show why employer coverage disappears when you leave the job"
            className="w-full px-3 py-2 rounded-lg bg-[#0d1520]/60 border border-[#406080]/40 text-[#e0e0e0] placeholder-[#606080] text-sm font-display focus:outline-none focus:border-[#c08020]/50"
          />
        </div>
      </section>

      {/* Generate */}
      <section className="rounded-xl border border-[#406080]/30 bg-[#111a28] p-5 space-y-4">
        <h2 className="font-display text-[#c08020] text-lg">Step 4: Make the script</h2>
        {selection ? (
          <p className="text-center text-[#606080] text-xs font-display">
            🏷️ {selection.topic} · 🎯 “{selection.painPoint || "no pain point chosen"}” · Tone: {tone}
                      </p>
        ) : (
          <p className="text-center text-[#606080] text-xs font-display">
            Pick a topic and a pain point above to get started.
          </p>
        )}
        <p className="text-center text-[11px] text-[#606080] font-display">
          Have your own words? <button type="button" onClick={() => setPrompter("paste")} className="underline hover:text-[#c08020]" data-perform-paste>Open the prompter and paste them</button>.
        </p>
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || !selection}
            className="px-8 py-4 rounded-lg bg-[#c08020] hover:bg-[#a06a18] disabled:bg-[#406080]/30 disabled:text-[#606080] text-[#0d1520] font-bold text-lg shadow-xl shadow-[#c08020]/20 transition-all font-display tracking-wider"
          >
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
      {error && (
          <div className="text-center p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm font-display">
            {error}
          </div>
        )}

        {result && (
          <div className="p-5 rounded-xl border border-[#c08020]/30 bg-[#0d1520]/60 text-[#e0e0e0] space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-display text-[#c08020] text-xl" data-script-title>📜 {result.title}</h3>
                <RegenButton part="title" label="title" loading={sectionLoading} busy={loading || hooksLoading} onClick={handleRegenerateSection} />
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPrompter("script")}
                  className="px-4 py-2 rounded-lg bg-[#E0B45C] hover:bg-[#f0c46c] text-[#0d1520] font-bold transition-all text-sm font-display"
                  data-perform
                >
                  🎥 Prompter
                </button>
                <RecordThisButton handoff={studioHandoff} onError={setError} />
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="shrink-0 px-4 py-2 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#c08020]/20 hover:border-[#c08020]/50 transition-all text-sm font-display disabled:opacity-50"
                >
                  {saving ? "💾 Saving..." : saved ? "✅ Saved!" : "💾 Save script"}
                </button>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="shrink-0 px-4 py-2 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50 transition-all text-sm font-display"
                >
                  {copied ? "✅ Copied!" : "📋 Copy All"}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="shrink-0 px-4 py-2 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50 transition-all text-sm font-display"
                >
                  {downloaded ? "✅ Downloaded!" : "⬇️ Download"}
                </button>
              </div>
            </div>

            <p className="text-[#a0a0a0] text-xs font-display">
              🏷️ {result.topic} · 🎯 {result.painPoint || "no pain point"} · Tone: {result.tone}
              {result.hookType ? ` · Hook: ${HOOK_TYPE_LABELS[result.hookType] ?? result.hookType}` : ""}
                          </p>

            {/* Hook options */}
            <div className="p-4 rounded-lg border border-[#c08020]/30 bg-[#204060]/10 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[#c08020] font-bold font-display text-sm">
                  🪝 Hook options (pick the one that opens the video)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(result.hook, setHookCopied)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50 transition-all text-xs font-display"
                  >
                    {hookCopied ? "✅ Copied!" : "📋 Copy Hook"}
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerateHooks}
                    disabled={hooksLoading || loading}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#c08020]/20 border border-[#c08020]/50 text-[#c08020] hover:bg-[#c08020]/30 transition-all text-xs font-display disabled:opacity-50"
                  >
                    {hooksLoading ? "Writing new hooks..." : "↻ New hooks only"}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {result.hooks.map((opt, idx) => {
                  const selected = opt.text === result.hook;
                  return (
                    <button
                      key={`${idx}-${opt.text.slice(0, 20)}`}
                      type="button"
                      onClick={() => selectHook(idx)}
                      aria-pressed={selected}
                      data-hook-option
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        selected
                          ? "border-[#c08020] bg-[#c08020]/10"
                          : "border-[#406080]/30 bg-[#0d1520]/40 hover:border-[#c08020]/50"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider text-[#e0b45a] font-display">
                        {selected ? "✅ " : ""}
                        Option {idx + 1}
                        {opt.hookType ? ` · ${HOOK_TYPE_LABELS[opt.hookType] ?? opt.hookType}` : ""}
                      </span>
                      <span className="block text-[#e0e0e0] leading-relaxed text-base font-display mt-0.5">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[#606080] text-xs font-display">
                “New Hooks Only” rewrites these three and leaves the script,
                call to action, captions, and hashtags untouched.
              </p>
            </div>

            {/* Script */}
            {result.script && (
              <div className="p-4 rounded-lg border border-[#406080]/30 bg-[#111a28]">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-[#c08020] font-bold font-display text-sm">🎬 Script</p>
                  <RegenButton part="script" label="script" loading={sectionLoading} busy={loading || hooksLoading} onClick={handleRegenerateSection} />
                </div>
                <p className="text-[#e0e0e0] leading-relaxed text-base font-display whitespace-pre-wrap" data-script-text>
                  {result.script}
                </p>
                <p className="text-[#606080] text-xs font-display mt-2">“New Script” keeps the chosen hook as the first line and leaves everything else alone.</p>
              </div>
            )}

            {/* Call to Action: three asks to choose from, or none at all */}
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
              note="The saved package, the copied text, and the prompter skip it."
            />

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
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading || hooksLoading || sectionLoading !== ""}
                className="px-6 py-3 rounded-lg bg-[#204060]/40 border border-[#406080]/50 text-[#e0e0e0] hover:bg-[#204060]/60 transition-all font-display text-sm disabled:opacity-50"
              >
                {loading ? "Making a fresh take..." : "↻ Make it all again"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Plan the B Roll: follows the finished script, never changes it. */}
      {showPlanner && (
      <BrollPlanner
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
                script: result.script,
                callToAction: cta,
              }
            : null
        }
      />
      )}
      {prompter && (
        <Prompter
          parts={prompter === "script" && result ? { hook: result.hook, body: result.scriptBody, cta } : null}
          scriptId={prompter === "script" ? savedId : undefined}
          title={prompter === "script" ? result?.title : undefined}
          onClose={() => setPrompter("")}
        />
      )}
    </div>
  );
}

const SECTION_LABEL: Record<ScriptPart, string> = { title: "title", script: "script", callToAction: "call to action", captions: "captions", hashtags: "hashtags" };

/** The small per section rewrite button. One section at a time; the rest of the package is untouched. */
function RegenButton({ part, label, loading, busy, onClick }: { part: ScriptPart; label: string; loading: ScriptPart | ""; busy: boolean; onClick: (part: ScriptPart) => void }) {
  const mine = loading === part;
  return (
    <button
      type="button"
      onClick={() => onClick(part)}
      disabled={busy || (loading !== "" && !mine)}
      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#c08020]/20 border border-[#c08020]/50 text-[#c08020] hover:bg-[#c08020]/30 transition-all text-xs font-display disabled:opacity-50"
      aria-label={`New ${label} only`}
      data-regen={part}
    >
      {mine ? "Working..." : `↻ New ${label.charAt(0).toUpperCase()}${label.slice(1)}`}
    </button>
  );
}
