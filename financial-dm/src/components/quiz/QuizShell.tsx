import type { ReactNode } from "react";
import { BRAND_HANDLE, BRAND_NAME, BRAND_TAGLINE, SOCIAL_LINKS } from "~/lib/brand";

/**
 * The frame around both public quizzes: John's photo and name up top
 * (smaller once the questions start), the quiz title, and a quiet footer
 * with his channels. No booking, no selling.
 */
export default function QuizShell({ title, compact, children }: { title: string; compact: boolean; children: ReactNode }) {
  return (
    <main className="min-h-dvh flex flex-col items-center py-8 px-4 relative" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      <div className={`text-center ${compact ? "mb-4" : "mb-6"}`}>
        <a href="/" className="inline-flex flex-col items-center gap-2 no-underline">
          <img src="/john.jpg" alt={BRAND_NAME} className={`rounded-full object-cover border-2 border-[#c8a24b] shadow-lg transition-all ${compact ? "h-12 w-12" : "h-24 w-24 sm:h-28 sm:w-28"}`} />
          <span className="font-display text-[#e8e4da] text-base">
            {BRAND_NAME} <span className="text-[#c8a24b]">·</span> <span className="text-[#c8a24b]">{BRAND_TAGLINE}</span>
          </span>
        </a>
        <h1 className={`font-display text-[#c8a24b] tracking-wide mt-2 ${compact ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"}`}>{title}</h1>
      </div>
      {children}
      <footer className="mt-10 text-center text-[#6b7686] text-xs font-body space-y-1">
        <p>
          {BRAND_HANDLE} on{" "}
          {Object.values(SOCIAL_LINKS).map((l, i, arr) => (
            <span key={l.label}>
              <a href={l.url} target="_blank" rel="noreferrer" className="text-[#9aa3b2] hover:text-[#e8e4da] underline underline-offset-2">
                {l.label}
              </a>
              {i < arr.length - 1 ? (i === arr.length - 2 ? " and " : ", ") : ""}
            </span>
          ))}
        </p>
        <p>Education, not personal financial advice.</p>
      </footer>
    </main>
  );
}
