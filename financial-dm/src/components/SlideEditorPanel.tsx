import { useEffect, useRef, useState } from "react";
import type { EditableSlide, SlideElement, HAlign, VPos, CustomBackground, SlideBorderId } from "~/lib/slideEditor";
import { BACKGROUNDS, SLIDE_BORDERS, TEXT_COLOR_PRESETS, elementColor, isCustomBackground } from "~/lib/slideEditor";
import type { ChangeEvent } from "react";

const ALIGN_OPTIONS: Array<{ value: HAlign; icon: string; label: string }> = [
  { value: "left", icon: "⬅️", label: "Align left" },
  { value: "center", icon: "⬆️", label: "Align center" },
  { value: "right", icon: "➡️", label: "Align right" },
];

const POSITION_OPTIONS: Array<{ value: VPos; icon: string; label: string }> = [
  { value: "top", icon: "🔼", label: "Place at top" },
  { value: "middle", icon: "⏺️", label: "Place in middle" },
  { value: "bottom", icon: "🔽", label: "Place at bottom" },
];

/** Everything that makes up a slide's look, copied as one unit by "apply to all". */
export interface SlideLook {
  background: string;
  backgroundImage?: string;
  border?: SlideBorderId;
}

export function lookOf(slide: EditableSlide): SlideLook {
  return { background: slide.background, backgroundImage: isCustomBackground(slide.background) ? slide.backgroundImage : undefined, border: slide.border };
}

type Tab = "background" | "border" | "text";

/**
 * The slide editor, docked to the bottom of the screen (the right on wide
 * screens) so the slide being edited stays in view while the picker
 * scrolls on its own. Three tabs: Background (brand colors or an upload),
 * Border (a solid rule), and Text. One button copies the whole look to
 * every slide.
 */
export default function SlideEditorPanel({
  slide,
  slideNumber,
  slideCount,
  customBackgrounds = [],
  onClose,
  onSelectBackground,
  onUpdateElement,
  onAddCustom,
  onRemoveElement,
  onUploadBackground,
  onSelectBorder,
  onApplyLookToAll,
  onColorAll,
  onColorAllSlides,
}: {
  slide: EditableSlide;
  slideNumber: number;
  slideCount: number;
  customBackgrounds?: CustomBackground[];
  onClose: () => void;
  onSelectBackground: (bgId: string, image?: string) => void;
  onUpdateElement: (elId: string, patch: Partial<SlideElement>) => void;
  onAddCustom: () => void;
  onRemoveElement: (elId: string) => void;
  onUploadBackground: (image: string) => void;
  onSelectBorder: (id: SlideBorderId | undefined) => void;
  onApplyLookToAll: (look: SlideLook) => void;
  onColorAll: (color: string | undefined) => void;
  onColorAllSlides: (color: string | undefined) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<Tab>("background");
  const [tall, setTall] = useState(false);
  const [applied, setApplied] = useState(false);
  const [coloredAll, setColoredAll] = useState(false);

  const slideColor = (() => {
    const colors = new Set(slide.elements.map((e) => e.color ?? ""));
    return colors.size === 1 ? [...colors][0] || undefined : null;
  })();

  useEffect(() => {
    document.body.classList.add("slide-editor-open");
    return () => document.body.classList.remove("slide-editor-open");
  }, []);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (dataUrl) onUploadBackground(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const applyAll = () => {
    onApplyLookToAll(lookOf(slide));
    setApplied(true);
    setTimeout(() => setApplied(false), 1500);
  };

  const tabButton = (id: Tab, label: string) => (
    <button type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-lg text-xs transition-all ${tab === id ? "bg-[#c8a24b] text-[#0d1520] font-bold" : "text-[#9aa3b2] hover:text-[#e8e4da] hover:bg-[#162235]"}`} aria-pressed={tab === id}>
      {label}
    </button>
  );

  const swatches = (current: string | undefined | null, onPick: (color: string | undefined) => void, size = "w-7 h-7") => (
    <div className="flex flex-wrap items-center gap-1.5">
      {TEXT_COLOR_PRESETS.map((c) => {
        const active = current !== null && (current ?? undefined) === c.value;
        return (
          <button key={c.id} type="button" onClick={() => onPick(c.value)} title={c.label} aria-label={`Text color ${c.label}`} aria-pressed={active} data-text-color={c.id} className={`${size} rounded-full border-2 transition-all flex items-center justify-center text-[10px] ${active ? "border-[#c8a24b] ring-2 ring-[#c8a24b]/50 scale-110" : "border-[#24364f] hover:border-[#c8a24b]/70"}`} style={c.value ? { background: c.value } : { background: "linear-gradient(135deg,#ffffff 0 50%,#0d1520 50% 100%)" }}>
            {!c.value && <span className="sr-only">Auto</span>}
          </button>
        );
      })}
    </div>
  );

  const thumbClass = (active: boolean) => `rounded-lg border overflow-hidden flex items-end justify-center transition-all ${active ? "border-[#c8a24b] ring-2 ring-[#c8a24b]" : "border-[#24364f] hover:border-[#c8a24b]/60"}`;

  return (
    <div className="fixed z-40 pointer-events-none inset-x-0 bottom-0 px-2 sm:px-4 lg:inset-x-auto lg:right-0 lg:top-0 lg:bottom-0 lg:px-0" data-slide-editor={slideNumber} role="region" aria-label={`Editing slide ${slideNumber} of ${slideCount}`}>
      <div className={`pointer-events-auto max-w-4xl mx-auto rounded-t-xl border border-b-0 border-[#c8a24b]/40 bg-[#111a28] shadow-[0_-12px_40px_rgba(0,0,0,0.55)] flex flex-col transition-[height] duration-200 lg:h-full lg:w-[372px] lg:max-w-none lg:mx-0 lg:rounded-none lg:rounded-l-xl lg:border-b lg:shadow-[-12px_0_40px_rgba(0,0,0,0.55)] ${tall ? "h-[82vh]" : "h-[46vh] sm:h-[44vh]"}`}>
        <div className="shrink-0 border-b border-[#24364f] px-3 py-2 flex flex-wrap items-center gap-2">
          <span className="text-[#c8a24b] font-bold text-sm mr-1">✏️ Slide {slideNumber} of {slideCount}</span>
          <div className="flex items-center gap-2 ml-auto lg:order-1">
            <button type="button" onClick={() => setTall((t) => !t)} className="w-8 h-8 rounded-lg border border-[#24364f] text-[#9aa3b2] hover:text-[#e8e4da] text-xs lg:hidden" title={tall ? "Shorter panel" : "Taller panel"} aria-label={tall ? "Make the editor shorter" : "Make the editor taller"}>
              {tall ? "⤓" : "⤒"}
            </button>
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold text-xs" data-editor-done>
              ✅ Done
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#0d1520]/70 p-0.5 lg:order-2 lg:w-full" role="tablist">
            {tabButton("background", "🎨 Background")}
            {tabButton("border", "▭ Border")}
            {tabButton("text", "✍️ Text")}
          </div>
          <button type="button" onClick={applyAll} className="px-3 py-1.5 rounded-lg border border-[#c8a24b]/40 text-[#c8a24b] hover:bg-[#c8a24b]/15 transition-all text-xs lg:order-3 lg:w-full" title="Copy this slide's background and border to every slide" data-apply-all>
            {applied ? "✅ Applied to all slides" : "Apply this look to all slides"}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3">
          {tab === "background" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[#9aa3b2] text-[11px] uppercase tracking-wider">Brand colors</p>
                <button type="button" onClick={() => fileRef.current?.click()} className="px-2.5 py-1 rounded-lg border border-[#c8a24b]/40 text-[#c8a24b] hover:bg-[#c8a24b]/15 transition-all text-[11px]">
                  ⬆️ Upload a picture
                </button>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFile} />
              </div>
              <div className="grid grid-cols-4 lg:grid-cols-3 gap-1.5">
                {BACKGROUNDS.map((bg) => {
                  const active = slide.background === bg.id;
                  return (
                    <button key={bg.id} type="button" onClick={() => onSelectBackground(bg.id)} style={bg.style} className={`aspect-[4/3] p-0.5 ${thumbClass(active)}`} title={bg.label} data-plain-bg={bg.id} aria-pressed={active}>
                      <span className={`text-[9px] px-0.5 rounded leading-tight ${bg.light ? "text-[#0d1520]" : "text-[#e8e4da]"}`}>{bg.label}</span>
                    </button>
                  );
                })}
                {customBackgrounds.map((cb) => {
                  const active = slide.background === cb.id;
                  return (
                    <button key={cb.id} type="button" onClick={() => onSelectBackground(cb.id, cb.image)} style={{ backgroundImage: `url(${cb.image})`, backgroundSize: "cover", backgroundPosition: "center" }} className={`aspect-[4/3] p-0.5 ${thumbClass(active)}`} title={cb.label} aria-pressed={active}>
                      <span className="text-[9px] px-0.5 rounded text-[#e8e4da] bg-black/50 leading-tight">{cb.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[#6b7686] text-[11px]">Navy, gold, and green only, so every slide matches the channel. A picture of your own is fine too.</p>
            </div>
          )}

          {tab === "border" && (
            <div className="space-y-2">
              <div className="grid grid-cols-5 lg:grid-cols-3 gap-1.5">
                <button type="button" onClick={() => onSelectBorder(undefined)} className={`aspect-square rounded-lg border flex items-center justify-center transition-all text-[10px] px-1 ${!slide.border ? "border-[#c8a24b] ring-2 ring-[#c8a24b] text-[#c8a24b]" : "border-[#24364f] text-[#9aa3b2] hover:border-[#c8a24b]/60"}`} title="No border" data-border="none" aria-pressed={!slide.border}>
                  None
                </button>
                {SLIDE_BORDERS.map((b) => {
                  const active = slide.border === b.id;
                  return (
                    <button key={b.id} type="button" onClick={() => onSelectBorder(b.id)} className={`aspect-square rounded-lg border transition-all text-[10px] flex items-center justify-center ${active ? "border-[#c8a24b] ring-2 ring-[#c8a24b]" : "border-[#24364f] hover:border-[#c8a24b]/60"}`} title={b.label} data-border={b.id} aria-pressed={active}>
                      <span className="block w-[70%] h-[70%] rounded-sm" style={{ border: `3px solid ${b.color}` }} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              <p className="text-[#6b7686] text-[11px]">A simple solid rule inset from the edge.</p>
            </div>
          )}

          {tab === "text" && (
            <div>
              <div className="rounded-lg border border-[#24364f]/60 bg-[#0d1520]/50 p-3 mb-3" data-slide-color>
                <p className="text-[#9aa3b2] text-[11px] uppercase tracking-wider mb-2">Text color for this slide</p>
                {swatches(slideColor, onColorAll)}
                <p className="text-[#6b7686] text-[11px] mt-2">Auto picks light or dark text for the background.</p>
                <button
                  type="button"
                  onClick={() => {
                    onColorAllSlides(slideColor === null ? undefined : slideColor);
                    setColoredAll(true);
                    setTimeout(() => setColoredAll(false), 1500);
                  }}
                  className="mt-2 px-3 py-1.5 rounded-lg border border-[#c8a24b]/40 text-[#c8a24b] hover:bg-[#c8a24b]/15 transition-all text-xs"
                  data-color-all-slides
                >
                  {coloredAll ? "✅ Applied to all slides" : "Use this text color on all slides"}
                </button>
              </div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[#9aa3b2] text-[11px] uppercase tracking-wider">Text on this slide</p>
                <button type="button" onClick={onAddCustom} className="px-3 py-1.5 rounded-lg bg-[#c8a24b]/15 border border-[#c8a24b]/40 text-[#c8a24b] hover:bg-[#c8a24b]/25 transition-all text-xs">
                  ➕ Add text
                </button>
              </div>
              <div className="space-y-3">
                {slide.elements
                  .filter((el) => el.role !== "brand")
                  .map((el, i) => (
                    <div key={el.id} className="rounded-lg border border-[#24364f]/60 bg-[#0d1520]/50 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9aa3b2] text-[10px] uppercase tracking-wider">
                          {el.role === "custom" ? "Custom text" : el.role === "tag" ? "Small label" : el.role === "heading" ? "Heading" : "Body"}
                          {el.role === "body" ? ` (line ${i + 1})` : ""}
                        </span>
                        {el.role === "custom" && (
                          <button type="button" onClick={() => onRemoveElement(el.id)} className="text-red-400/70 hover:text-red-400 text-xs" title="Remove this text">
                            🗑️ Remove
                          </button>
                        )}
                      </div>
                      <textarea value={el.text} onChange={(e) => onUpdateElement(el.id, { text: e.target.value })} rows={2} className="w-full px-3 py-2 rounded-lg bg-[#111a28] border border-[#24364f] text-[#e8e4da] placeholder-[#6b7686] text-sm focus:outline-none focus:border-[#c8a24b]/60 resize-none" placeholder="Type the text for this slide..." />
                      <div className="flex items-center gap-2" data-element-color={el.id}>
                        <span className="text-[#6b7686] text-[11px] shrink-0">Color</span>
                        <span className="w-4 h-4 rounded-full border border-[#24364f] shrink-0" style={{ background: elementColor(el, slide.background) }} aria-hidden="true" />
                        {swatches(el.color, (c) => onUpdateElement(el.id, { color: c }), "w-5 h-5")}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6b7686] text-[11px] mr-1">Align</span>
                          {ALIGN_OPTIONS.map((opt) => (
                            <button key={opt.value} type="button" onClick={() => onUpdateElement(el.id, { align: opt.value })} title={opt.label} className={`w-8 h-8 rounded-md border flex items-center justify-center text-xs transition-all ${el.align === opt.value ? "border-[#c8a24b] bg-[#c8a24b]/20" : "border-[#24364f] text-[#9aa3b2] hover:border-[#c8a24b]/50"}`}>
                              {opt.icon}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[#6b7686] text-[11px] mr-1">Position</span>
                          {POSITION_OPTIONS.map((opt) => (
                            <button key={opt.value} type="button" onClick={() => onUpdateElement(el.id, { vpos: opt.value })} title={opt.label} className={`w-8 h-8 rounded-md border flex items-center justify-center text-xs transition-all ${el.vpos === opt.value ? "border-[#c8a24b] bg-[#c8a24b]/20" : "border-[#24364f] text-[#9aa3b2] hover:border-[#c8a24b]/50"}`}>
                              {opt.icon}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
