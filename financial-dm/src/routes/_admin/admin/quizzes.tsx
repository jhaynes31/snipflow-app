import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QUIZZES, siteOrigin } from "~/lib/brand";

/**
 * Quizzes tab: a landing view that links to each public quiz, its leads,
 * and where its copy and numbers are set. The quizzes have no admin screens
 * of their own, so nothing is duplicated here.
 */
export const Route = createFileRoute("/_admin/admin/quizzes")({
  component: QuizzesPage,
});

const card = "rounded-xl border border-[#24364f] bg-[#111a28]";
const btn = "inline-block px-3 py-1.5 rounded-lg border border-[#24364f] text-[#9aa3b2] hover:text-[#e8e4da] hover:border-[#c8a24b]/60 font-display text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24b]";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const linkTo = (to: string, search?: Record<string, string>) => ({ to, search } as any);

const CARDS = [
  { id: "wealth", icon: "💚", name: QUIZZES.financial.label, href: QUIZZES.financial.path, blurb: "A quick money snapshot: where someone stands and the first thing to work on. Leads arrive with their score.", config: "Question copy and the free guides live in the quiz config files." },
  { id: "insurance", icon: "🛡️", name: QUIZZES.life_insurance.label, href: QUIZZES.life_insurance.path, blurb: "Coverage check: how much protection a family would need and the gap. Leads arrive with their tier.", config: "Estimate values and tier copy live in the quiz config files. Settings shows them read only." },
];

function QuizzesPage() {
  // Decided in the browser so the server and the client render the same text.
  const [origin, setOrigin] = useState("your site");
  useEffect(() => setOrigin(siteOrigin() || window.location.origin || "your site"), []);
  return (
    <main className="min-h-dvh py-6 px-4" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }} data-quizzes>
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display text-[#c8a24b]">📝 Quizzes</h1>
          <p className="text-[#9aa3b2] text-xs mt-1">Both quizzes feed Leads. Preview them as a visitor would; you stay signed in here.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {CARDS.map((q) => (
            <section key={q.id} className={`${card} p-4 space-y-3`} data-quiz-card={q.id}>
              <h2 className="font-display text-[#e8e4da] text-lg">{q.icon} {q.name}</h2>
              <p className="text-[#9aa3b2] text-sm">{q.blurb}</p>
              <div className="flex flex-wrap gap-2">
                <a href={q.href} target="_blank" rel="noreferrer" className={btn}>👁️ Preview ↗</a>
                <Link {...linkTo("/admin/leads")} className={btn}>Leads</Link>
              </div>
              <p className="text-[11px] text-[#6b7686]">{q.config}</p>
            </section>
          ))}
        </div>
        <section className={`${card} p-4`}>
          <h2 className="font-display text-[#c8a24b] text-sm">Sending people to a quiz</h2>
          <p className="text-[#9aa3b2] text-xs mt-1">Put the quiz address in your TikTok and YouTube bios: {origin}{QUIZZES.financial.path} for the Money Check-Up and {origin}{QUIZZES.life_insurance.path} for the Life Insurance Check.</p>
        </section>
      </div>
    </main>
  );
}
