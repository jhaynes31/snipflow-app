import type { ReactNode } from "react";

/**
 * One question on a cream card: a small label, the question, John's plain
 * line under it, the answer buttons, and Back and Next. Shared by both
 * quizzes so they look and feel the same.
 */
export interface QuestionOption {
  id: string;
  text: string;
}

export default function QuestionCard({
  label,
  question,
  john,
  options,
  selected,
  onSelect,
  onBack,
  onNext,
  nextLabel = "Next →",
  step,
  total,
  children,
}: {
  label: string;
  question: string;
  john?: string;
  options: QuestionOption[];
  selected?: string;
  onSelect: (id: string) => void;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  step: number;
  total: number;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md mx-auto px-1 animate-slide-in" data-question={label}>
      <div className="w-full flex flex-col gap-2 items-center">
        <div className="w-full flex gap-1.5" aria-hidden="true">
          {Array.from({ length: total }).map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${i < step - 1 ? "bg-[#c8a24b]" : i === step - 1 ? "bg-[#c8a24b] animate-pulse" : "bg-[#24364f]"}`} />
          ))}
        </div>
        <p className="text-xs text-[#9aa3b2] font-body tracking-wider uppercase">
          Question {step} of {total}
        </p>
      </div>

      <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] shadow-2xl shadow-black/40 p-5 sm:p-6 text-[#1b2230]">
        <p className="font-body tracking-widest text-[11px] uppercase text-[#a98430]">{label}</p>
        <h2 className="mt-2 text-xl sm:text-2xl font-bold font-display text-[#0d1520] leading-snug">{question}</h2>
        {john && <p className="mt-2 text-sm text-[#4a5262] font-body leading-relaxed">{john}</p>}

        <div className="mt-5 flex flex-col gap-2.5" role="radiogroup" aria-label={question}>
          {options.map((opt) => {
            const isSelected = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelect(opt.id)}
                className={`w-full px-4 py-3 rounded-lg border-2 text-left font-medium font-body transition-all duration-200 ${isSelected ? "border-[#0d1520] bg-[#0d1520] text-[#f4efe4] shadow-lg" : "border-[#c8a24b]/40 bg-white/60 text-[#1b2230] hover:border-[#a98430] hover:bg-white"}`}
                data-option={opt.id}
              >
                {opt.text}
              </button>
            );
          })}
        </div>
        {children}

        <div className="mt-5 flex justify-between items-center">
          {onBack ? (
            <button type="button" onClick={onBack} className="px-4 py-2.5 rounded-lg font-body text-sm text-[#4a5262] hover:text-[#0d1520] transition-all">
              ← Back
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={onNext} disabled={!selected} className={`px-6 py-2.5 rounded-lg font-display text-sm transition-all ${selected ? "bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold shadow-lg shadow-[#2f8f5b]/30" : "bg-[#9aa3b2]/40 text-[#4a5262] cursor-not-allowed"}`} data-next>
            {nextLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
