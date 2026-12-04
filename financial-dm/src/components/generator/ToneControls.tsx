import { TONES } from "~/lib/contentOptions";

/**
 * Shared "Step 2": the tone John wants for this piece. Used by every
 * generator (and shared across the hub).
 */
export default function ToneControls({
  tone,
  onTone,
  heading = "Step 2: Set the tone",
}: {
  tone: string;
  onTone: (tone: string) => void;
  heading?: string;
}) {
  return (
    <section className="rounded-xl border border-[#24364f] bg-[#111a28] p-5 space-y-4">
      <h2 className="font-display text-[#c8a24b] text-lg">{heading}</h2>
      <p className="text-[#9aa3b2] text-sm">
        Pick one tone and the whole piece is written in that tone alone.
        Only Mix blends all three. Every tone is still John talking, never a
        different person.
      </p>
      <div className="flex flex-wrap gap-2 justify-center">
        {TONES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onTone(t)}
            aria-pressed={tone === t}
            className={`px-4 py-2 rounded-lg font-display text-sm transition-all border ${
              tone === t
                ? "bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] shadow-lg shadow-[#c8a24b]/20"
                : "bg-[#111a28] text-[#9aa3b2] border-[#24364f] hover:border-[#c8a24b]/60 hover:text-[#e8e4da]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
    </section>
  );
}
