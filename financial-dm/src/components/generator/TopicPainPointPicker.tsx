import { useState } from "react";
import type { TopicPick, TopicSelection } from "~/server/topics";
import { PILLARS, pillarLabel, type PillarId } from "~/lib/scriptFormats";

/**
 * The shared "Step 1" of every generator: pick from three topics (or up to
 * three for social cards), then pick the pain point the content should
 * speak to. The selection flows into every generation prompt next to the
 * topic and the supporting fact.
 *
 * State lives in the parent so the generator hub can share one picker across
 * its tabs. `mode` is "single" for script, meme, and carousel and "multi" for
 * social cards (one card per selected topic).
 */
export default function TopicPainPointPicker({
  mode,
  picks,
  selections,
  rolling,
  onRoll,
  onChange,
  heading = "Step 1: Pick a topic",
  pillar,
  onPillar,
}: {
  mode: "single" | "multi";
  picks: TopicPick[];
  selections: TopicSelection[];
  rolling: boolean;
  onRoll: () => void;
  onChange: (next: TopicSelection[]) => void;
  heading?: string;
  /** The pillar the next pick draws from; undefined means any pillar. */
  pillar?: PillarId;
  onPillar?: (next: PillarId | undefined) => void;
}) {
  const [editingFactKey, setEditingFactKey] = useState<string | null>(null);

  const keyOf = (t: { topic: string; fact: string }) => `${t.topic} | ${t.fact}`;
  // A selection matches a pick by topic + original fact; John may have edited
  // the fact text, so we track the original on the selection as well.
  const findSelection = (pick: TopicPick) =>
    selections.find((s) => s.topic === pick.topic && (s.fact === pick.fact || s.sourceFact === pick.fact));

  const toggleTopic = (pick: TopicPick) => {
    const existing = findSelection(pick);
    if (existing) {
      onChange(selections.filter((s) => s !== existing));
      return;
    }
    const next: TopicSelection = {
      topic: pick.topic,
      fact: pick.fact,
      sourceFact: pick.fact,
      painPoint: pick.painPoints[0] ?? "",
    };
    if (mode === "single") onChange([next]);
    else if (selections.length < 3) onChange([...selections, next]);
  };

  const updateSelection = (target: TopicSelection, patch: Partial<TopicSelection>) => {
    onChange(selections.map((s) => (s === target ? { ...s, ...patch } : s)));
  };

  return (
    <section className="rounded-xl border border-[#24364f] bg-[#111a28] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="font-display text-[#c8a24b] text-lg">{heading}</h2>
        {picks.length > 0 && (
          <button
            type="button"
            onClick={onRoll}
            disabled={rolling}
            className="px-3 py-1.5 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-xs font-display disabled:opacity-50"
          >
            {rolling ? "Picking..." : "↻ Pick 3 more"}
          </button>
        )}
      </div>


      {onPillar && (
        <div className="space-y-1.5" data-pillar-picker>
          <p className="text-[#9aa3b2] text-xs">Pillar: which part of money this piece is about. Every pick draws from it.</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onPillar(undefined)} aria-pressed={!pillar} className={`px-2.5 py-1 rounded-full border text-xs transition-all ${!pillar ? "bg-[#2f8f5b] text-white border-[#2f8f5b]" : "bg-[#162235] text-[#9aa3b2] border-[#24364f] hover:border-[#2f8f5b]"}`} data-pillar="any">
              Any pillar
            </button>
            {PILLARS.map((p) => (
              <button key={p.id} type="button" onClick={() => onPillar(p.id)} aria-pressed={pillar === p.id} title={p.blurb} className={`px-2.5 py-1 rounded-full border text-xs transition-all ${pillar === p.id ? "bg-[#2f8f5b] text-white border-[#2f8f5b]" : "bg-[#162235] text-[#9aa3b2] border-[#24364f] hover:border-[#2f8f5b]"}`} data-pillar={p.id}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {picks.length === 0 && (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onRoll}
            disabled={rolling}
            className="px-6 py-3 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold shadow-lg shadow-[#c8a24b]/20 transition-all font-display text-lg disabled:opacity-50"
          >
            {rolling ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-[#0d1520] border-t-transparent rounded-full animate-spin" />
                Picking topics...
              </span>
            ) : (
              "Pick 3 topics"
            )}
          </button>
          <p className="text-[#6b7686] text-xs font-display text-center">
            Every tool shares this step. Pick a topic, then the exact
            worry the viewer walks in with.
          </p>
        </div>
      )}

      {picks.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {picks.map((pick) => {
              const sel = findSelection(pick);
              const selected = Boolean(sel);
              const disabled = mode === "multi" && !selected && selections.length >= 3;
              return (
                <button
                  key={keyOf(pick)}
                  type="button"
                  onClick={() => toggleTopic(pick)}
                  disabled={disabled}
                  aria-pressed={selected}
                  className={`text-left p-4 rounded-xl border text-[#e8e4da] text-sm font-display space-y-1 transition-all disabled:opacity-40 ${
                    selected
                      ? "border-[#c8a24b] bg-[#c8a24b]/15 shadow-lg shadow-[#c8a24b]/20"
                      : "border-[#c8a24b]/30 bg-[#c8a24b]/5 hover:border-[#c8a24b]/60 hover:bg-[#c8a24b]/10"
                  }`}
                >
                  <p className="text-[#c8a24b] font-bold text-base uppercase tracking-wide flex items-center justify-between gap-2">
                    <span>🏷️ {pick.topic}</span>
                    {selected && <span aria-hidden="true">✅</span>}
                  </p>
                  <p className="leading-relaxed">{sel?.fact ?? pick.fact}</p>
                  <p className="text-[10px] uppercase tracking-wider text-[#7fd08a] pt-1">{pillarLabel(pick.pillar)}</p>
                </button>
              );
            })}
          </div>

          {selections.length === 0 && (
            <p className="text-center text-[#9aa3b2] text-sm font-display">
              {mode === "multi"
                ? "Tap up to three topics. Each becomes its own card."
                : "Click a topic to select it, then choose the viewer's pain point below."}
            </p>
          )}

          {/* Pain point chooser, one block per selected topic */}
          {selections.map((sel) => {
            const pick = picks.find(
              (p) => p.topic === sel.topic && (p.fact === sel.fact || p.fact === sel.sourceFact),
            );
            const options = pick?.painPoints ?? [];
            const isCustom = sel.painPoint !== "" && !options.includes(sel.painPoint);
            const factKey = keyOf(sel);
            const editingFact = editingFactKey === factKey;
            return (
              <div
                key={factKey}
                className="rounded-lg border border-[#24364f] bg-[#0d1520]/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[#e8e4da] text-sm font-display">
                    🎯 Pain point for{" "}
                    <span className="text-[#c8a24b] font-bold">{sel.topic}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingFactKey(editingFact ? null : factKey)}
                    className="text-xs text-[#9aa3b2] hover:text-[#c8a24b] font-display transition-colors"
                  >
                    {editingFact ? "✅ Done editing fact" : "✏️ Edit the fact"}
                  </button>
                </div>
                {editingFact && (
                  <textarea
                    value={sel.fact}
                    onChange={(e) => updateSelection(sel, { fact: e.target.value })}
                    rows={3}
                    className="w-full p-3 rounded-lg border border-[#24364f] bg-[#111a28] text-[#e8e4da] font-display text-sm resize-none focus:outline-none focus:border-[#c8a24b]/50"
                  />
                )}
                <p className="text-[#6b7686] text-xs font-display">
                  Which worry does this piece answer? The content speaks to it
                  directly.
                </p>
                <div className="flex flex-wrap gap-2">
                  {options.map((pp) => {
                    const on = sel.painPoint === pp;
                    return (
                      <button
                        key={pp}
                        type="button"
                        onClick={() => updateSelection(sel, { painPoint: pp })}
                        aria-pressed={on}
                        className={`px-3 py-1.5 rounded-full border text-xs font-display text-left transition-all ${
                          on
                            ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] font-bold"
                            : "bg-[#162235] text-[#e8e4da] border-[#24364f] hover:border-[#c8a24b]/50"
                        }`}
                      >
                        “{pp}”
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={isCustom ? sel.painPoint : ""}
                  onChange={(e) => updateSelection(sel, { painPoint: e.target.value })}
                  placeholder="Or write the viewer's situation in your own words"
                  className="w-full px-3 py-2 rounded-lg bg-[#111a28] border border-[#24364f] text-[#e8e4da] placeholder-[#6b7686] text-xs font-display focus:outline-none focus:border-[#c8a24b]/50"
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
