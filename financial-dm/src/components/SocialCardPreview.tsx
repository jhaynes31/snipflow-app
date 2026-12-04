import { BRAND_HANDLE, BRAND_NAME, PALETTE } from "~/lib/brand";
import type { CSSProperties } from "react";
import type { SocialCard } from "~/server/socialCardGenerator";
import { backgroundStyle, borderColor, isLightBackground } from "~/lib/slideEditor";

/**
 * Renders a single square, branded social card. Both formats share the
 * frame, palette, fonts, and the name mark in the corner; they differ only
 * in how the text is arranged:
 *
 *  - "trap" (Myth or Math): a common belief up top, then the numbers that
 *    confirm or bust it.
 *  - "stat": ONE striking statistic shown huge, with a supporting sentence.
 *
 * Purely presentational, so the same component renders at 1080 pixels on
 * the export stage for a one to one PNG capture.
 */
export default function SocialCardPreview({
  card,
  themeBackground,
  themeBorder,
  className = "",
  refEl,
}: {
  card: SocialCard;
  /** A BACKGROUNDS id; navy when missing. */
  themeBackground?: string;
  /** A SLIDE_BORDERS id, or none. */
  themeBorder?: string;
  className?: string;
  refEl?: (el: HTMLDivElement | null) => void;
}) {
  const bg = themeBackground || "navy";
  const style: CSSProperties = { ...backgroundStyle(bg), aspectRatio: "1 / 1" };
  const rule = borderColor(themeBorder);
  const isTrap = card.format === "trap";
  const light = isLightBackground(bg);
  const c = light
    ? { heading: "text-[#0d1520]", body: "text-[#1b2230]", muted: "text-[#2b3442]", gold: "text-[#0d1520]", green: "text-[#1f6b43]", chipBg: "bg-white/40", line: "bg-[#0d1520]/40", rule: "border-[#0d1520]/30" }
    : { heading: "text-[#f4efe4]", body: "text-[#e8e4da]", muted: "text-[#9aa3b2]", gold: "text-[#c8a24b]", green: "text-[#7fd08a]", chipBg: "bg-[#0d1520]/50", line: "bg-[#c8a24b]/50", rule: "border-[#c8a24b]/30" };

  return (
    <div ref={refEl} style={style} data-card-format={card.format} className={`relative w-full rounded-xl border border-[#24364f] overflow-hidden flex flex-col [container-type:inline-size] ${className}`}>
      {rule && <div aria-hidden="true" data-slide-border={themeBorder} className="absolute pointer-events-none z-[1]" style={{ inset: "3cqw", border: `0.7cqw solid ${rule}` }} />}
      <div className="relative z-[2] flex flex-col h-full min-h-0 p-[7cqw] pb-[10cqw]">
        {card.topic && (
          <div className="shrink-0 flex justify-center">
            <span className={`inline-block px-[3cqw] py-[0.8cqw] rounded-full ${c.chipBg} border border-current/20 ${c.green} text-[2.4cqw] font-body tracking-wider uppercase`}>{card.topic}</span>
          </div>
        )}

        {isTrap ? (
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-y-[1.8cqw] overflow-hidden py-[1.5cqw]">
            <div className="shrink-0 flex flex-col items-center gap-[0.9cqw] text-center max-w-full">
              <span className={`shrink-0 inline-block px-[2.5cqw] py-[0.8cqw] rounded ${c.chipBg} ${c.muted} text-[2.5cqw] font-body tracking-widest uppercase`}>Myth</span>
              <p className={`shrink-0 font-display font-bold ${c.heading} text-[4.6cqw] leading-[1.25] line-clamp-3 break-words`}>{card.headline || "Something that sounds true"}</p>
            </div>
            <div className={`shrink-0 flex items-center justify-center gap-[2cqw] ${c.gold} font-body text-[2.6cqw]`}>
              <span className={`h-[0.35cqw] w-[16cqw] ${c.line}`} />
              <span>or</span>
              <span className={`h-[0.35cqw] w-[16cqw] ${c.line}`} />
            </div>
            <div className="shrink-0 flex flex-col items-center gap-[0.9cqw] text-center max-w-full">
              <span className={`shrink-0 inline-block px-[2.5cqw] py-[0.8cqw] rounded ${c.chipBg} ${c.green} text-[2.5cqw] font-body tracking-widest uppercase`}>Math</span>
              <p className={`shrink-0 font-body ${c.body} text-[3.3cqw] leading-[1.4] line-clamp-5 break-words`}>{card.body || "The numbers that settle it"}</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col justify-center items-center gap-[1.8cqw] text-center overflow-hidden py-[1.5cqw]">
            <p className={`shrink-0 font-display font-bold ${c.heading} text-[6cqw] leading-[1.2] line-clamp-3 break-words`}>{card.headline || "One striking statistic"}</p>
            {card.body && <p className={`shrink-0 font-body ${c.body} text-[3.3cqw] leading-[1.4] max-w-[94%] line-clamp-4 break-words`}>{card.body}</p>}
          </div>
        )}

        {card.punchline && (
          <div className="shrink-0 flex justify-center">
            <p className={`shrink-0 text-center italic font-body ${c.muted} text-[2.9cqw] line-clamp-2`}>{card.punchline}</p>
          </div>
        )}
      </div>
      <div aria-hidden="true" data-name-mark className="absolute z-[3] pointer-events-none select-none text-right leading-tight" style={{ right: "5.5cqw", bottom: "4.2cqw", color: light ? PALETTE.navy : PALETTE.gold }}>
        <span className="block font-display font-bold text-[2.3cqw] tracking-wide">{BRAND_NAME}</span>
        <span className="block font-body text-[1.8cqw] tracking-wider opacity-85">{BRAND_HANDLE}</span>
      </div>
    </div>
  );
}
