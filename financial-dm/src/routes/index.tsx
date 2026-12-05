import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND_HANDLE, BRAND_NAME, BRAND_PROMISE, BRAND_TAGLINE, EDUCATION_DISCLAIMER, QUIZZES, SOCIAL_LINKS } from "~/lib/brand";
import { PILLARS } from "~/lib/scriptFormats";

export const Route = createFileRoute("/")({
  component: Home,
});

const SOCIAL_ICON: Record<string, string> = { TikTok: "🎵", YouTube: "▶️", LinkedIn: "💼" };

/**
 * The landing page: John's face, name, and tagline, what you'll learn here,
 * his channels, and the two free check-ups (the Money Check-Up first).
 * Everything reads from the brand settings file; no booking, no selling.
 */
function Home() {
  const pillars = PILLARS.filter((p) => p.id !== "protection");
  return (
    <main className="min-h-dvh text-[#e8e4da]" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      {/* Hero */}
      <section className="px-6 pt-14 pb-10 text-center flex flex-col items-center gap-5">
        <img src="/john.jpg" alt={BRAND_NAME} className="h-40 w-40 sm:h-52 sm:w-52 rounded-full object-cover border-4 border-[#c8a24b] shadow-2xl shadow-black/50" data-headshot />
        <div>
          <h1 className="text-4xl sm:text-6xl font-display font-bold tracking-tight">{BRAND_NAME}</h1>
          <p className="text-[#c8a24b] text-xl sm:text-2xl font-display mt-2">{BRAND_TAGLINE}</p>
          <p className="text-[#9aa3b2] text-sm font-body mt-1">{BRAND_HANDLE}</p>
        </div>
        <p className="max-w-md text-lg font-body text-[#e8e4da] leading-relaxed">{BRAND_PROMISE}</p>
        <div className="flex flex-wrap justify-center gap-3" data-social-links>
          {Object.values(SOCIAL_LINKS).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="px-5 py-3 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold font-display transition-all shadow-lg shadow-[#c8a24b]/20">
              <span aria-hidden="true">{SOCIAL_ICON[l.label] ?? "🔗"}</span> {l.label}
            </a>
          ))}
        </div>
        <p className="text-[#9aa3b2] text-sm font-body">One new video every day. Follow along, no catch.</p>
      </section>

      {/* What you'll learn */}
      <section className="px-6 py-10 border-t border-[#24364f]/60">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-center font-display text-2xl text-[#c8a24b]">What you'll learn here</h2>
          <p className="text-center text-[#9aa3b2] font-body text-sm mt-2 max-w-xl mx-auto">Beginner friendly, plain words, real dollar examples. One idea at a time, never a lecture.</p>
          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-pillars>
            {pillars.map((p) => (
              <li key={p.id} className="rounded-xl border border-[#24364f] bg-[#111a28] p-4">
                <p className="font-display text-[#e8e4da]">{p.label}</p>
                <p className="text-[#9aa3b2] text-xs font-body mt-1 leading-relaxed">{p.blurb}</p>
              </li>
            ))}
            <li className="rounded-xl border border-[#24364f] bg-[#111a28] p-4">
              <p className="font-display text-[#e8e4da]">Protecting what you have</p>
              <p className="text-[#9aa3b2] text-xs font-body mt-1 leading-relaxed">Insurance explained once in a while, as a tip, never a pitch.</p>
            </li>
          </ul>
        </div>
      </section>

      {/* Check-ups */}
      <section className="px-6 py-10 border-t border-[#24364f]/60">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-center font-display text-2xl text-[#c8a24b]">Two free check-ups</h2>
          <p className="text-center text-[#9aa3b2] font-body text-sm mt-2">A couple of minutes each. You get a plain answer and a free guide. Nobody calls you.</p>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4" data-quiz-links>
            <Link to={QUIZZES.financial.path} className="rounded-2xl border-2 border-[#2f8f5b] bg-[#2f8f5b]/10 hover:bg-[#2f8f5b]/20 p-6 transition-all no-underline" data-quiz="financial">
              <p className="text-3xl" aria-hidden="true">
                💚
              </p>
              <p className="font-display text-xl text-[#e8e4da] mt-2">{QUIZZES.financial.label}</p>
              <p className="text-[#9aa3b2] font-body text-sm mt-1 leading-relaxed">Ten questions. Where your money stands in five areas, and the one thing to work on first.</p>
              <p className="text-[#7fd08a] font-display text-sm mt-3">Start the check-up →</p>
            </Link>
            <Link to={QUIZZES.life_insurance.path} className="rounded-2xl border border-[#24364f] bg-[#111a28] hover:border-[#c8a24b] p-6 transition-all no-underline" data-quiz="life_insurance">
              <p className="text-3xl" aria-hidden="true">
                🛡️
              </p>
              <p className="font-display text-xl text-[#e8e4da] mt-2">{QUIZZES.life_insurance.label}</p>
              <p className="text-[#9aa3b2] font-body text-sm mt-1 leading-relaxed">If someone counts on you: a rough, honest estimate of what they'd need, what you have, and the gap.</p>
              <p className="text-[#c8a24b] font-display text-sm mt-3">Start the check →</p>
            </Link>
          </div>
        </div>
      </section>

      <footer className="px-6 py-8 border-t border-[#24364f]/60 text-center text-[#6b7686] text-xs font-body space-y-1">
        <p>
          {BRAND_NAME} · {BRAND_TAGLINE} · {BRAND_HANDLE}
        </p>
        <p className="max-w-md mx-auto">{EDUCATION_DISCLAIMER}</p>
      </footer>
    </main>
  );
}
