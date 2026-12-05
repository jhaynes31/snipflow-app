import { BRAND_HANDLE, SOCIAL_LINKS } from "~/lib/brand";
import { guidePageUrl, guidePdfUrl, type GuidePage } from "~/lib/guides";

/**
 * The last screen of both quizzes: the free guide the answers earned, with
 * a download and a read-online link, then John's channels. No booking.
 */
export default function GuideReveal({ guide, repeat, note }: { guide: GuidePage; repeat?: boolean; note?: string }) {
  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md animate-slide-in" data-guide-reveal={guide.id}>
      <p className="text-sm text-[#c8a24b] font-body tracking-wider uppercase">🎁 Your free guide</p>
      {repeat && <p className="text-[#9aa3b2] text-sm font-body text-center max-w-sm">You've taken this one before, so here's your guide again in case you lost it.</p>}
      <div className="w-full rounded-2xl border border-[#c8a24b]/40 bg-[#f4efe4] p-6 text-center text-[#1b2230] shadow-2xl shadow-black/40">
        <div className="text-5xl" aria-hidden="true">
          {guide.icon}
        </div>
        <h2 className="mt-3 font-display text-2xl text-[#0d1520]">{guide.title}</h2>
        <p className="mt-1 text-[#4a5262] font-body text-sm">{guide.subtitle}</p>
        {note && <p className="mt-3 text-[#4a5262] font-body text-sm italic">{note}</p>}
        <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
          <a href={guidePdfUrl(guide.id)} download className="px-5 py-3 rounded-lg bg-[#2f8f5b] hover:bg-[#1f6b43] text-white font-bold font-display transition-all" data-guide-download>
            ⬇️ Download the PDF
          </a>
          <a href={guidePageUrl(guide.id)} className="px-5 py-3 rounded-lg border-2 border-[#0d1520]/30 text-[#0d1520] hover:bg-white font-bold font-display transition-all">
            Read it online
          </a>
        </div>
      </div>
      <div className="text-center space-y-3">
        <p className="text-[#e8e4da] font-body">One money idea broken down every day. Follow along:</p>
        <div className="flex flex-wrap justify-center gap-2">
          {Object.values(SOCIAL_LINKS).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold font-display text-sm transition-all">
              {l.label}
            </a>
          ))}
        </div>
        <p className="text-[#6b7686] text-xs font-body">{BRAND_HANDLE}</p>
      </div>
    </div>
  );
}
