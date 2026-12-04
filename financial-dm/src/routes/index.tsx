import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND_HANDLE, BRAND_NAME, BRAND_PROMISE, BRAND_TAGLINE, QUIZZES, SOCIAL_LINKS } from "~/lib/brand";

export const Route = createFileRoute("/")({
  component: Home,
});

/**
 * The landing page: John's face, name, and tagline, one line on what you
 * learn here, his social links, and the two quizzes. Everything reads from
 * the brand settings file. (Full design pass in rebrand Phase 5.)
 */
function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 pb-20 text-center" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      <img src="/john.jpg" alt={BRAND_NAME} className="h-40 w-40 sm:h-52 sm:w-52 rounded-full object-cover border-4 border-[#c8a24b] shadow-xl" />
      <div>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-6xl font-display text-[#e8e4da]">{BRAND_NAME}</h1>
        <p className="text-[#c8a24b] text-lg sm:text-xl font-display mt-2">{BRAND_TAGLINE}</p>
        <p className="text-[#9aa3b2] text-sm mt-1">{BRAND_HANDLE}</p>
      </div>
      <p className="max-w-md text-lg text-[#e8e4da]">{BRAND_PROMISE}</p>

      <div className="flex flex-wrap justify-center gap-3">
        {Object.values(SOCIAL_LINKS).map((l) => (
          <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="px-5 py-3 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold font-display transition-all">
            {l.label}
          </a>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-3 mt-2">
        <Link to={QUIZZES.financial.path} className="px-5 py-3 rounded-lg border-2 border-[#2f8f5b] text-[#7fd08a] hover:bg-[#2f8f5b]/15 font-bold font-display transition-all">
          {QUIZZES.financial.label}
        </Link>
        <Link to={QUIZZES.life_insurance.path} className="px-5 py-3 rounded-lg border-2 border-[#24364f] text-[#9aa3b2] hover:border-[#c8a24b] hover:text-[#e8e4da] font-bold font-display transition-all">
          {QUIZZES.life_insurance.label}
        </Link>
      </div>
    </main>
  );
}
