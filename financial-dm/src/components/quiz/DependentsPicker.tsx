import { DEPENDENT_IDS, DEPENDENT_META, isSolo, type Dependents, type DependentId } from "~/lib/coverageEngine";
import { DEPENDENTS_BUTTON, DEPENDENTS_PROMPT, PETS_LINE, SOLO_LINE, YOUNGEST_OPTIONS, YOUNGEST_PROMPT } from "~/lib/lifeCheck";
import type { YoungestAge } from "~/lib/coverageConfig";

const MAX_KIDS = 6;

/**
 * "Who counts on you?": multi-select cards, a kids stepper, the youngest
 * child follow-up, and the exclusive "nobody depends on me" card.
 */
export default function DependentsPicker({ value, onChange, onNext, onBack }: { value: Dependents; onChange: (d: Dependents) => void; onNext: () => void; onBack: () => void }) {
  const has = (id: DependentId) => value.members.includes(id);
  const solo = isSolo(value) && value.members.length > 0;
  const needsYoungest = has("kids") && !has("solo") && !value.youngest;
  const canContinue = value.members.length > 0 && !needsYoungest;

  const toggle = (id: DependentId) => {
    let members = [...value.members];
    if (id === "solo") members = has("solo") ? members.filter((m) => m !== "solo") : ["solo", ...members.filter((m) => m === "pets")];
    else if (has(id)) members = members.filter((m) => m !== id);
    else members = [...members.filter((m) => m !== "solo" || id === "pets"), id];
    onChange({ ...value, members, kids: members.includes("kids") ? Math.max(1, value.kids || 1) : value.kids });
  };
  const setKids = (n: number) => onChange({ ...value, kids: Math.max(1, Math.min(MAX_KIDS, n)) });

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md mx-auto px-1 animate-slide-in" data-dependents>
      <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] shadow-2xl shadow-black/40 p-5 sm:p-6 text-[#1b2230]">
        <p className="font-body tracking-widest text-[11px] uppercase text-[#a98430]">Who counts on you</p>
        <h2 className="mt-2 text-xl sm:text-2xl font-bold font-display text-[#0d1520] leading-snug">{DEPENDENTS_PROMPT}</h2>
        <div className="mt-5 grid grid-cols-1 gap-2.5" role="group" aria-label="Who depends on you">
          {DEPENDENT_IDS.map((id) => {
            const meta = DEPENDENT_META[id];
            const on = has(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} className={`w-full px-4 py-3 rounded-lg border-2 text-left font-body transition-all flex items-center gap-3 ${on ? "border-[#0d1520] bg-[#0d1520] text-[#f4efe4]" : "border-[#c8a24b]/40 bg-white/60 hover:border-[#a98430] hover:bg-white"}`} data-dependent={id}>
                <span className="text-xl" aria-hidden="true">
                  {meta.icon}
                </span>
                <span className="flex-1">
                  <span className="block font-medium">{meta.label}</span>
                  <span className={`block text-xs ${on ? "text-[#9aa3b2]" : "text-[#4a5262]"}`}>{meta.hint}</span>
                </span>
                {id === "kids" && on && (
                  <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button type="button" aria-label="Fewer kids" onClick={() => setKids(value.kids - 1)} className="w-7 h-7 rounded border border-[#9aa3b2] text-[#f4efe4]">
                      −
                    </button>
                    <span className="w-6 text-center tabular-nums" data-kids>
                      {value.kids >= MAX_KIDS ? "6+" : value.kids}
                    </span>
                    <button type="button" aria-label="More kids" onClick={() => setKids(value.kids + 1)} className="w-7 h-7 rounded border border-[#9aa3b2] text-[#f4efe4]">
                      +
                    </button>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {has("pets") && <p className="mt-3 text-sm text-[#4a5262] font-body">{PETS_LINE}</p>}
        {solo && <p className="mt-3 text-sm text-[#4a5262] font-body">{SOLO_LINE}</p>}
        {has("kids") && !has("solo") && (
          <div className="mt-4" role="radiogroup" aria-label={YOUNGEST_PROMPT}>
            <p className="font-body text-sm font-medium">{YOUNGEST_PROMPT}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {YOUNGEST_OPTIONS.map((opt) => (
                <button key={opt.id} type="button" role="radio" aria-checked={value.youngest === opt.id} onClick={() => onChange({ ...value, youngest: opt.id as YoungestAge })} className={`px-3 py-1.5 rounded-full border-2 text-sm font-body ${value.youngest === opt.id ? "border-[#0d1520] bg-[#0d1520] text-[#f4efe4]" : "border-[#c8a24b]/40 bg-white/60 hover:border-[#a98430]"}`} data-youngest={opt.id}>
                  {opt.text}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-between items-center">
          <button type="button" onClick={onBack} className="px-4 py-2.5 rounded-lg font-body text-sm text-[#4a5262] hover:text-[#0d1520]">
            ← Back
          </button>
          <button type="button" onClick={onNext} disabled={!canContinue} className={`px-6 py-2.5 rounded-lg font-display text-sm transition-all ${canContinue ? "bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold" : "bg-[#9aa3b2]/40 text-[#4a5262] cursor-not-allowed"}`} data-next>
            {DEPENDENTS_BUTTON} →
          </button>
        </div>
      </div>
    </div>
  );
}
