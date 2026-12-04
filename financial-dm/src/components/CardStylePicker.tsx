import { BACKGROUNDS, SLIDE_BORDERS } from "~/lib/slideEditor";

/**
 * Background color and border rule for a batch of social cards. Used by the
 * card tool and by the saved library, always placed directly above the
 * cards it changes so John sees the result as he clicks.
 */
export default function CardStylePicker({
  themeBackground,
  themeBorder,
  onBackground,
  onBorder,
  note = "Background and border apply to every card below and show up in the PNG export.",
  status,
}: {
  themeBackground?: string;
  themeBorder?: string;
  onBackground: (id: string | undefined) => void;
  onBorder: (id: string | undefined) => void;
  note?: string;
  /** A short line such as "Saved" or "Saving..." shown beside the note. */
  status?: string;
}) {
  const chip = (on: boolean) => `px-3 py-1.5 rounded-lg text-xs border transition-all ${on ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b]" : "bg-[#162235] border-[#24364f] text-[#9aa3b2] hover:border-[#c8a24b]/60"}`;
  return (
    <div className="space-y-3 p-4 rounded-lg border border-[#24364f] bg-[#111a28]" data-card-style>
      <div>
        <p className="text-[#c8a24b] font-bold text-sm mb-2">🎨 Background</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {BACKGROUNDS.map((b) => (
            <button key={b.id} type="button" onClick={() => onBackground(b.id === "navy" ? undefined : b.id)} className={chip((themeBackground ?? "navy") === b.id)} aria-pressed={(themeBackground ?? "navy") === b.id} data-card-backdrop={b.id}>
              <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-black/20" style={b.style} aria-hidden="true" />
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[#c8a24b] font-bold text-sm mb-2">▭ Border</p>
        <div className="flex flex-wrap gap-2 justify-center">
          <button type="button" onClick={() => onBorder(undefined)} className={chip(!themeBorder)} aria-pressed={!themeBorder} data-card-border="none">
            None
          </button>
          {SLIDE_BORDERS.map((b) => (
            <button key={b.id} type="button" onClick={() => onBorder(b.id)} className={chip(themeBorder === b.id)} aria-pressed={themeBorder === b.id} data-card-border={b.id}>
              <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-black/20" style={{ background: b.color }} aria-hidden="true" />
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-center text-[#6b7686] text-xs">
        {note}
        {status ? <span className="ml-2 text-[#7fd08a]" data-card-style-status>{status}</span> : null}
      </p>
    </div>
  );
}
