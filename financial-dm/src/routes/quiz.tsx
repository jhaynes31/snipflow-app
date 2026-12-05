import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useMemo } from "react";
import LeadModal, { type LeadSubmitOutcome } from "~/components/LeadModal";
import QuizShell from "~/components/quiz/QuizShell";
import QuestionCard from "~/components/quiz/QuestionCard";
import DependentsPicker from "~/components/quiz/DependentsPicker";
import GuideReveal from "~/components/quiz/GuideReveal";
import { saveLeadWithRetry } from "~/lib/leadSubmit";
import { COVERAGE_CONFIG } from "~/lib/coverageConfig";
import { DEPENDENT_IDS, EMPTY_DEPENDENTS, TIER_NAME, approxDollars, computeCoverage, dependentsSummary, roundTo10k, type CoverageResult, type DependentId, type LifeAnswers } from "~/lib/coverageEngine";
import { BUSINESS_NOTE, COVERAGE_LEAD_LINE, GAP_LABEL, MOSTLY_WORK_LINE, NO_GAP_LINE, PART_LABELS, RESULTS_DISCLAIMER, SOLO_PART_LABEL, TIER_COPY, TIER_ICON, YOUNGEST_OPTIONS, optionText, visibleQuestions, type LifeQuestion } from "~/lib/lifeCheck";
import { guideById, guideForLife } from "~/lib/guides";
import { QUIZZES } from "~/lib/brand";
import { saveLead } from "~/server/leads";
import { readUtm, storedUtm } from "~/lib/utm";

/**
 * The Life Insurance Check: who counts on you, a few money questions, two
 * coverage questions, then a plain estimate of what they would need, what
 * you have, and the gap, with a free guide picked from the answers.
 */
type Phase = "intro" | "dependents" | "money" | "coverage" | "result" | "guide";
const PHASES: Phase[] = ["intro", "dependents", "money", "coverage", "result", "guide"];

interface QuizState {
  phase: Phase;
  /** Index within the current question group. */
  step: number;
  answers: LifeAnswers;
  leadCaptured?: boolean;
  guideId?: string;
}

const STORAGE_KEY = "life_check_v2";
const FRESH: QuizState = { phase: "intro", step: 0, answers: { dependents: EMPTY_DEPENDENTS } };
const SHOW_UNCONFIRMED_BANNER = Boolean(import.meta.env.DEV) && !COVERAGE_CONFIG.confirmedByJohn;

function loadState(): QuizState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<QuizState>;
    if (!p || typeof p !== "object") return null;
    const a = (p.answers && typeof p.answers === "object" ? p.answers : {}) as Partial<LifeAnswers>;
    const members = Array.isArray(a.dependents?.members) ? a.dependents!.members.filter((m): m is DependentId => (DEPENDENT_IDS as readonly string[]).includes(m)) : [];
    const youngest = YOUNGEST_OPTIONS.some((o) => o.id === a.dependents?.youngest) ? a.dependents!.youngest : undefined;
    return {
      phase: PHASES.includes(p.phase as Phase) ? (p.phase as Phase) : "intro",
      step: Math.max(0, Number(p.step) || 0),
      answers: { ...a, dependents: { members, kids: Math.max(1, Math.min(6, Number(a.dependents?.kids) || 1)), youngest } },
      leadCaptured: Boolean(p.leadCaptured),
      guideId: typeof p.guideId === "string" ? p.guideId : undefined,
    };
  } catch {
    return null;
  }
}
function saveState(state: QuizState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}
const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export const Route = createFileRoute("/quiz")({
  head: () => ({ meta: [{ title: `${QUIZZES.life_insurance.label} · Money, Broken Down` }, { name: "description", content: "A rough, honest estimate of how much life insurance the people who count on you would need, what you have, and the gap. Free, no sales pitch." }] }),
  component: LifeCheckPage,
});

function LifeCheckPage() {
  const [state, setState] = useState<QuizState>(FRESH);
  const [hydrated, setHydrated] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [utm] = useState(() => readUtm("life_utm"));

  useEffect(() => {
    const saved = loadState();
    if (saved) setState(saved);
    setHydrated(true);
  }, []);

  const update = useCallback((patch: Partial<QuizState> | ((prev: QuizState) => Partial<QuizState>)) => {
    setState((prev) => {
      const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
      saveState(next);
      return next;
    });
  }, []);
  const scrollTop = useCallback(() => {
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);
  useEffect(() => {
    if (hydrated) scrollTop();
  }, [state.phase, state.step, hydrated, scrollTop]);

  // Everything below is derived from the full answer set, every render, so going back and changing an answer can never double count.
  const result = useMemo(() => computeCoverage(state.answers), [state.answers]);
  const moneyQs = useMemo(() => visibleQuestions(state.answers, "money"), [state.answers]);
  const coverageQs = useMemo(() => visibleQuestions(state.answers, "coverage"), [state.answers]);
  const group: LifeQuestion[] = state.phase === "money" ? moneyQs : state.phase === "coverage" ? coverageQs : [];
  const q = group[Math.min(state.step, Math.max(0, group.length - 1))];
  const totalQs = moneyQs.length + coverageQs.length;
  const questionNumber = state.phase === "coverage" ? moneyQs.length + state.step + 1 : state.step + 1;
  const guide = guideById(state.guideId) ?? guideForLife(result.guide);

  const setAnswer = (key: LifeQuestion["key"], id: string) => {
    update((prev) => {
      const answers = { ...prev.answers, [key]: id } as LifeAnswers;
      // Switching between "paycheck" and "no paycheck" changes which work coverage question applies, so a stale answer to the other one is dropped.
      if (key === "income" && (prev.answers.income === "none") !== (id === "none")) delete answers.employer;
      return { answers };
    });
  };
  const handleNext = () => {
    if (state.phase === "money") {
      if (state.step < moneyQs.length - 1) update({ step: state.step + 1 });
      else update({ phase: "coverage", step: 0 });
    } else if (state.phase === "coverage") {
      if (state.step < coverageQs.length - 1) update({ step: state.step + 1 });
      else update({ phase: "result", step: 0 });
    }
  };
  const handleBack = () => {
    if (state.phase === "money") {
      if (state.step > 0) update({ step: state.step - 1 });
      else update({ phase: "dependents" });
    } else if (state.phase === "coverage") {
      if (state.step > 0) update({ step: state.step - 1 });
      else update({ phase: "money", step: Math.max(0, moneyQs.length - 1) });
    } else if (state.phase === "dependents") update({ phase: "intro" });
  };

  const handleGetGuide = () => {
    if (state.leadCaptured) {
      update({ phase: "guide", guideId: result.guide });
      return;
    }
    setShowModal(true);
  };

  const handleSubmitLead = async (name: string, email: string, phone: string, foundVia: string): Promise<LeadSubmitOutcome> => {
    const stored = storedUtm("life_utm");
    const finalUtm = { utm_source: utm.utm_source || stored.utm_source, utm_medium: utm.utm_medium || stored.utm_medium, utm_campaign: utm.utm_campaign || stored.utm_campaign };
    const a = state.answers;
    const tierName = TIER_NAME[result.tier];
    try {
      const saved = await saveLeadWithRetry(() =>
        saveLead({
          data: {
            name,
            email,
            phone,
            age_range: a.age ?? "",
            dependents: dependentsSummary(a.dependents),
            has_insurance: result.have > 0 ? "Yes" : "No",
            biggest_concern: "",
            timeline: "",
            household_income: optionText("income", a.income, a),
            ...finalUtm,
            found_via: foundVia,
            quiz_type: "insurance",
            quiz_result: result.mostlyWork ? `${tierName} · mostly through work` : tierName,
            party: dependentsSummary(a.dependents),
            youngest_age: a.dependents.members.includes("kids") ? (YOUNGEST_OPTIONS.find((o) => o.id === a.dependents.youngest)?.text ?? "") : "",
            income_bracket: optionText("income", a.income, a),
            mortgage_bracket: optionText("mortgage", a.mortgage, a),
            debt_bracket: optionText("debts", a.debts, a),
            education_choice: a.dependents.members.includes("kids") ? optionText("education", a.education, a) : "",
            employer_coverage: optionText("employer", a.employer, a),
            personal_coverage: optionText("personal", a.personal, a),
            est_damage: roundTo10k(result.need),
            est_shield: roundTo10k(result.have),
            est_gap: roundTo10k(result.gap),
            armor_tier: tierName,
            armor_cursed: result.mostlyWork ? "yes" : "no",
            loot_id: result.guide,
          },
        }),
      );
      if (!saved.ok && saved.serverError) console.error("[lead] save failed on the server; sending the visitor on");
      else if (!saved.ok) return { error: saved.error ?? "Please check your details and try again.", field: saved.field };
    } catch (e) {
      console.error("[lead] save threw:", e);
    }
    setShowModal(false);
    update({ leadCaptured: true, phase: "guide", guideId: result.guide });
  };

  const inQuestions = state.phase === "money" || state.phase === "coverage";
  const compact = inQuestions || state.phase === "dependents";

  return (
    <QuizShell title={QUIZZES.life_insurance.label} compact={compact}>
      {SHOW_UNCONFIRMED_BANNER && (
        <div className="fixed top-0 inset-x-0 z-40 bg-[#c83a3a] text-white text-center text-xs font-bold py-1" role="status">
          Estimate values not yet confirmed by John.
        </div>
      )}

      {state.phase === "intro" && (
        <div className="flex flex-col items-center gap-6 w-full max-w-md animate-slide-in" data-intro>
          <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] p-6 text-center text-[#1b2230] shadow-2xl shadow-black/40">
            <p className="font-display text-xl text-[#0d1520]">You can't know when. But you can know how much.</p>
            <p className="mt-3 font-body text-[#4a5262] leading-relaxed">A few questions about who counts on you and what you'd leave behind, then a rough, honest estimate of what they'd need, what you have today, and the gap. Nothing to buy, nobody to call.</p>
          </div>
          <button type="button" onClick={() => update({ phase: "dependents" })} className="w-full max-w-xs px-6 py-4 rounded-lg bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold text-lg shadow-xl shadow-[#2f8f5b]/20 transition-all font-display tracking-wide" data-start>
            Start the check
          </button>
          <p className="text-[#6b7686] text-xs text-center max-w-xs font-body leading-relaxed">Amounts are rough brackets, never exact figures, and they stay on this device until you choose to leave your details at the end.</p>
        </div>
      )}

      {state.phase === "dependents" && hydrated && <DependentsPicker value={state.answers.dependents} onChange={(dependents) => update((prev) => ({ answers: { ...prev.answers, dependents } }))} onNext={() => update({ phase: "money", step: 0 })} onBack={handleBack} />}

      {inQuestions && q && hydrated && (
        <QuestionCard key={`${state.phase}-${state.step}`} label={q.label} question={q.question} john={q.john} options={q.options} selected={state.answers[q.key]} onSelect={(id) => setAnswer(q.key, id)} onBack={handleBack} onNext={handleNext} nextLabel={state.phase === "coverage" && state.step === coverageQs.length - 1 ? "See my estimate →" : "Next →"} step={questionNumber} total={totalQs} />
      )}

      {state.phase === "result" && <CoverageResults result={result} answers={state.answers} onGetGuide={handleGetGuide} onChangeAnswer={() => update({ phase: "coverage", step: Math.max(0, coverageQs.length - 1) })} />}

      {state.phase === "guide" && <GuideReveal guide={guide} note={result.mostlyWork ? "Picked because most of your coverage is through work." : result.have > 0 ? "Picked because you already have coverage worth checking on." : "Picked so the people who count on you would know where everything is."} />}

      <LeadModal isOpen={showModal} onSubmit={handleSubmitLead} onClose={() => setShowModal(false)} subtitle={COVERAGE_LEAD_LINE} />
    </QuizShell>
  );
}

function CoverageResults({ result, answers, onGetGuide, onChangeAnswer }: { result: CoverageResult; answers: LifeAnswers; onGetGuide: () => void; onChangeAnswer: () => void }) {
  const rows: Array<[string, number]> = result.solo ? [[SOLO_PART_LABEL, result.parts.D]] : [[PART_LABELS.D, result.parts.D], [PART_LABELS.I, result.parts.I], [PART_LABELS.M, result.parts.M], [PART_LABELS.E, result.parts.E]];
  const business = answers.dependents.members.includes("business") && !result.solo;
  const pct = result.need > 0 ? Math.min(100, Math.round((result.have / result.need) * 100)) : 100;
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md mx-auto px-1 animate-slide-in" data-results>
      <div className="text-center">
        <div className="text-5xl" aria-hidden="true">
          {TIER_ICON[result.tier]}
        </div>
        <h2 className="mt-2 text-3xl sm:text-4xl font-display text-[#c8a24b]" data-tier>
          {TIER_NAME[result.tier]}
        </h2>
        <p className="mt-3 text-[#e8e4da] font-body max-w-sm mx-auto leading-relaxed">{TIER_COPY[result.tier]}</p>
      </div>

      <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] shadow-2xl shadow-black/40 p-5 sm:p-6 text-[#1b2230]">
        <p className="text-center font-body tracking-widest text-[11px] uppercase text-[#a98430]">What they would need</p>
        <dl className="mt-3 text-sm space-y-1.5" data-breakdown>
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-[#4a5262]">{label}</dt>
              <dd className="tabular-nums">{approxDollars(value)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 font-bold text-[#0d1520] border-t border-[#a98430]/40 pt-1.5">
            <dt>Total need</dt>
            <dd className="tabular-nums">{approxDollars(result.need, 10_000)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#4a5262]">What you have today</dt>
            <dd className="tabular-nums">{approxDollars(result.have)}</dd>
          </div>
          <div className="flex justify-between gap-3 font-bold text-[#0d1520]">
            <dt>{GAP_LABEL}</dt>
            <dd className="tabular-nums" data-gap>
              {result.gap > 0 ? approxDollars(result.gap) : "$0"}
            </dd>
          </div>
        </dl>
        <div className="mt-3 h-2 rounded-full bg-[#0d1520]/10 overflow-hidden" aria-hidden="true">
          <div className="h-full rounded-full bg-[#2f8f5b]" style={{ width: `${Math.max(3, pct)}%` }} />
        </div>
        <p className="mt-1 text-xs text-[#4a5262] font-body">{result.gap > 0 ? `What you have covers about ${pct}% of the need.` : NO_GAP_LINE}</p>
        {result.mostlyWork && (
          <p className="mt-3 text-xs text-[#8b2020] font-body leading-relaxed" data-mostly-work>
            {MOSTLY_WORK_LINE}
          </p>
        )}
        {result.assumptions.map((note) => (
          <p key={note} className="mt-3 text-xs text-[#4a5262] italic leading-relaxed font-body" data-assumption>
            {note}
          </p>
        ))}
        {business && (
          <p className="mt-3 text-xs text-[#4a5262] leading-relaxed font-body" data-business-note>
            {BUSINESS_NOTE}
          </p>
        )}
        <p className="mt-4 text-[11px] text-[#4a5262] leading-relaxed border-t border-[#a98430]/40 pt-3 font-body" data-disclaimer>
          {RESULTS_DISCLAIMER}
        </p>
      </div>

      <button type="button" onClick={onGetGuide} className="w-full max-w-xs px-6 py-4 rounded-lg bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold text-lg shadow-xl shadow-[#2f8f5b]/20 transition-all font-display tracking-wide" data-get-guide>
        🎁 Get my free guide
      </button>
      <p className="text-[#6b7686] text-xs text-center font-body -mt-3 max-w-xs">A short guide picked from your answers. No sales call.</p>
      <button type="button" onClick={onChangeAnswer} className="text-[#6b7686] hover:text-[#9aa3b2] text-xs font-body underline underline-offset-4">
        ← Change an answer
      </button>
    </div>
  );
}
