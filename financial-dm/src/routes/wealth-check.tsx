import { createFileRoute } from "@tanstack/react-router";
import { useState, useCallback, useEffect, useMemo } from "react";
import LeadModal, { type LeadSubmitOutcome } from "~/components/LeadModal";
import QuizShell from "~/components/quiz/QuizShell";
import QuestionCard from "~/components/quiz/QuestionCard";
import GuideReveal from "~/components/quiz/GuideReveal";
import { saveLeadWithRetry } from "~/lib/leadSubmit";
import { MONEY_QUESTIONS, TIPS, computeScore, scoresFromAnswers } from "~/lib/moneyCheck";
import { AREA_META, FIRST_MOVES, TIER_META, areaPercent, computeProfile, formatMod, type Answers, type Profile } from "~/lib/moneyProfile";
import { guideById, guideForArea } from "~/lib/guides";
import { QUIZZES } from "~/lib/brand";
import { saveLead } from "~/server/leads";
import { readUtm, storedUtm } from "~/lib/utm";

type Phase = "intro" | "questions" | "result" | "guide";
const PHASES: Phase[] = ["intro", "questions", "result", "guide"];
const TOTAL = MONEY_QUESTIONS.length;

/**
 * The Money Check-Up: ten questions, a plain result with five areas and one
 * first move, then a free guide once the person leaves their details.
 * Everything is saved to sessionStorage so a refresh resumes where they were.
 */
interface QuizState {
  phase: Phase;
  questionIndex: number;
  answers: Answers;
  leadCaptured?: boolean;
  guideId?: string;
  guideRepeat?: boolean;
}

const STORAGE_KEY = "money_checkup_v1";
const FRESH: QuizState = { phase: "intro", questionIndex: 0, answers: {} };

function loadState(): QuizState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<QuizState>;
    if (!p || typeof p !== "object") return null;
    return {
      phase: PHASES.includes(p.phase as Phase) ? (p.phase as Phase) : "intro",
      questionIndex: Math.max(0, Math.min(TOTAL - 1, Number(p.questionIndex) || 0)),
      answers: p.answers && typeof p.answers === "object" ? p.answers : {},
      leadCaptured: Boolean(p.leadCaptured),
      guideId: typeof p.guideId === "string" ? p.guideId : undefined,
      guideRepeat: Boolean(p.guideRepeat),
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

export const Route = createFileRoute("/wealth-check")({
  head: () => ({ meta: [{ title: `${QUIZZES.financial.label} · Money, Broken Down` }, { name: "description", content: "Ten quick questions, a plain picture of where your money stands, and one first move. Free, no sales pitch." }] }),
  component: MoneyCheckUpPage,
});

function MoneyCheckUpPage() {
  const [state, setState] = useState<QuizState>(FRESH);
  const [hydrated, setHydrated] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [utm] = useState(() => readUtm("money_utm"));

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

  const profile = useMemo(() => computeProfile(MONEY_QUESTIONS, state.answers), [state.answers]);
  const scrollTop = useCallback(() => {
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  const q = MONEY_QUESTIONS[state.questionIndex];
  const guide = guideById(state.guideId) ?? (profile.weakestArea ? guideForArea(profile.weakestArea) : null);

  const handleNext = () => {
    if (state.questionIndex < TOTAL - 1) update({ questionIndex: state.questionIndex + 1 });
    else update({ phase: "result" });
    scrollTop();
  };
  const handleBack = () => {
    if (state.questionIndex > 0) update({ questionIndex: state.questionIndex - 1 });
    else update({ phase: "intro" });
    scrollTop();
  };

  /** The one exit from the results: the guide. Captures the lead first, once. */
  const handleGetGuide = () => {
    if (state.leadCaptured) {
      update({ phase: "guide" });
      scrollTop();
      return;
    }
    setShowModal(true);
  };

  const handleSubmitLead = async (name: string, email: string, phone: string, foundVia: string): Promise<LeadSubmitOutcome> => {
    const stored = storedUtm("money_utm");
    const finalUtm = { utm_source: utm.utm_source || stored.utm_source, utm_medium: utm.utm_medium || stored.utm_medium, utm_campaign: utm.utm_campaign || stored.utm_campaign };
    let guideId = guide?.id;
    let guideRepeat = false;
    try {
      const saved = await saveLeadWithRetry(() =>
        saveLead({
          data: {
            name,
            email,
            phone,
            age_range: "",
            dependents: "",
            has_insurance: "",
            biggest_concern: "",
            timeline: "",
            ...finalUtm,
            found_via: foundVia,
            quiz_type: "financial-health",
            quiz_result: TIER_META[profile.tier].title,
            quiz_score: computeScore(scoresFromAnswers(state.answers)),
            character_tier: TIER_META[profile.tier].title,
            character_class: "",
            weakest_stat: profile.weakestArea ?? "",
            stats_json: JSON.stringify(profile.areas),
            loot_id: guideId ?? "",
          },
        }),
      );
      if (!saved.ok && saved.serverError) {
        console.error("[lead] save failed on the server; sending the visitor on");
      } else if (!saved.ok) {
        return { error: saved.error ?? "Please check your details and try again.", field: saved.field };
      }
      if (saved.lootId) {
        guideId = saved.lootId;
        guideRepeat = Boolean(saved.repeat);
      }
    } catch (e) {
      console.error("[lead] save threw:", e);
    }
    setShowModal(false);
    update({ leadCaptured: true, phase: "guide", guideId, guideRepeat });
    scrollTop();
  };

  const inQuestions = state.phase === "questions";

  return (
    <QuizShell title={QUIZZES.financial.label} compact={inQuestions}>
      {state.phase === "intro" && (
        <div className="flex flex-col items-center gap-6 w-full max-w-md animate-slide-in" data-intro>
          <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] p-6 text-center text-[#1b2230] shadow-2xl shadow-black/40">
            <p className="font-display text-xl text-[#0d1520]">Ten questions. Two minutes. No wrong answers.</p>
            <p className="mt-3 font-body text-[#4a5262] leading-relaxed">You'll get a plain picture of where your money stands in five areas, the one thing to work on first, and a free guide for it. Nothing to buy, nobody to call.</p>
          </div>
          <button type="button" onClick={() => { update({ phase: "questions", questionIndex: 0 }); scrollTop(); }} className="w-full max-w-xs px-6 py-4 rounded-lg bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold text-lg shadow-xl shadow-[#2f8f5b]/20 transition-all font-display tracking-wide" data-start>
            Start the check-up
          </button>
          <p className="text-[#6b7686] text-xs text-center max-w-xs font-body leading-relaxed">Your answers stay on this device until you choose to leave your details at the end.</p>
        </div>
      )}

      {inQuestions && q && hydrated && (
        <QuestionCard key={state.questionIndex} label={q.label} question={q.question} john={q.john} options={q.options} selected={state.answers[q.key]} onSelect={(id) => update((prev) => ({ answers: { ...prev.answers, [q.key]: id } }))} onBack={handleBack} onNext={handleNext} nextLabel={state.questionIndex === TOTAL - 1 ? "See my results →" : "Next →"} step={state.questionIndex + 1} total={TOTAL} />
      )}

      {state.phase === "result" && <MoneyResults profile={profile} answers={state.answers} onGetGuide={handleGetGuide} leadCaptured={Boolean(state.leadCaptured)} onChangeAnswer={() => { update({ phase: "questions", questionIndex: 0 }); scrollTop(); }} />}

      {state.phase === "guide" && guide && <GuideReveal guide={guide} repeat={state.guideRepeat} note={profile.weakestArea ? `Picked for your ${AREA_META[profile.weakestArea].name.toLowerCase()}, the area with the most room to grow.` : undefined} />}

      <LeadModal isOpen={showModal} onSubmit={handleSubmitLead} onClose={() => setShowModal(false)} />
    </QuizShell>
  );
}

function MoneyResults({ profile, answers, onGetGuide, leadCaptured, onChangeAnswer }: { profile: Profile; answers: Answers; onGetGuide: () => void; leadCaptured: boolean; onChangeAnswer: () => void }) {
  const tier = TIER_META[profile.tier];
  const weakest = profile.weakestArea;
  const strongest = profile.strongestArea;
  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-6 animate-slide-in" data-results>
      <div className="text-center">
        <p className="text-xs font-body uppercase tracking-widest text-[#9aa3b2]">Where you stand</p>
        <h2 className="mt-1 text-3xl sm:text-4xl font-display text-[#c8a24b]" data-tier>
          {tier.title}
        </h2>
        <p className="mt-3 text-[#e8e4da] font-body max-w-sm mx-auto leading-relaxed">{tier.line}</p>
      </div>

      <div className="w-full rounded-2xl border border-[#24364f] bg-[#111a28] p-5 space-y-3" data-areas>
        <h3 className="text-center text-sm font-display uppercase tracking-widest text-[#c8a24b]">Your five areas</h3>
        {profile.activeAreas.map((k) => {
          const v = profile.areas[k];
          const pct = areaPercent(v);
          return (
            <div key={k} data-area={k}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-display text-[#e8e4da]">
                  <span aria-hidden="true">{AREA_META[k].icon}</span> {AREA_META[k].name}
                  {k === strongest && <span className="ml-2 text-[10px] uppercase tracking-wider text-[#7fd08a]">strongest</span>}
                  {k === weakest && <span className="ml-2 text-[10px] uppercase tracking-wider text-[#c8a24b]">work on first</span>}
                </span>
                <span className="text-xs font-body text-[#9aa3b2] tabular-nums">{formatMod(v)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-[#0d1520] overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(6, pct)}%`, backgroundColor: v < 0 ? "#a98430" : "#2f8f5b" }} />
              </div>
              <p className="mt-1 text-xs text-[#9aa3b2] font-body">{AREA_META[k].meaning}</p>
            </div>
          );
        })}
      </div>

      {weakest && (
        <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] p-5 text-[#1b2230]" data-first-move>
          <p className="text-[#a98430] text-[11px] font-body tracking-widest uppercase text-center">Your first move</p>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold font-display text-[#0d1520] text-center">Build your {AREA_META[weakest].name.toLowerCase()}</h3>
          <p className="mt-3 font-body leading-relaxed text-center">{FIRST_MOVES[weakest]}</p>
          <p className="mt-3 text-[#4a5262] text-xs font-body text-center">John</p>
        </div>
      )}

      <details className="w-full rounded-lg border border-[#24364f] bg-[#111a28] px-4 py-3">
        <summary className="cursor-pointer text-sm font-display text-[#9aa3b2] hover:text-[#e8e4da]">Question by question</summary>
        <ul className="mt-3 space-y-3">
          {MONEY_QUESTIONS.map((q) => {
            const opt = q.options.find((o) => o.id === answers[q.key]);
            const pts = opt?.points ?? 0;
            const band = pts >= 10 ? "high" : pts >= 4 ? "mid" : "low";
            return (
              <li key={q.key} className="text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#e8e4da] font-display">{q.label}</span>
                  <span className="text-[#9aa3b2] text-right font-body">{opt?.text ?? "—"}</span>
                </div>
                <p className="mt-0.5 text-[#9aa3b2] font-body leading-relaxed">{TIPS[q.key][band]}</p>
              </li>
            );
          })}
        </ul>
      </details>

      <button type="button" onClick={onGetGuide} className="w-full max-w-sm px-6 py-4 rounded-lg bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold text-lg shadow-xl shadow-[#2f8f5b]/20 transition-all font-display tracking-wide" data-get-guide>
        🎁 Get my free guide
      </button>
      <p className="text-[#6b7686] text-xs text-center font-body -mt-3 max-w-sm">{leadCaptured ? "A short guide for the area with the most room to grow." : "Tell John where to send it: a short guide for the area with the most room to grow. No sales call."}</p>
      <button type="button" onClick={onChangeAnswer} className="text-[#6b7686] hover:text-[#9aa3b2] text-xs font-body underline underline-offset-4">
        ← Change an answer
      </button>
    </div>
  );
}
