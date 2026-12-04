import { useRef, useLayoutEffect, useState } from "react";
import type { CSSProperties, PointerEvent as RPointerEvent } from "react";
import type { EditableSlide, SlideElement } from "~/lib/slideEditor";
import { borderColor, elementColor, isLightBackground, roleClassName, slideBackgroundStyle } from "~/lib/slideEditor";
import { BRAND_HANDLE, BRAND_NAME, PALETTE } from "~/lib/brand";

/** Clamp a drag offset (in slide percent) so text stays on the card. */
function clampOffset(v: number, limit = 60): number {
  return Math.max(-limit, Math.min(limit, v));
}

/**
 * Renders a single square slide from the editable model. The background is
 * a flat brand color (or an uploaded picture), an optional solid rule runs
 * inset from the edge, and the name mark sits small in the bottom right
 * corner of every slide.
 *
 * Text elements are draggable: an offset (stored as percentages of the
 * slide) is applied on top of the element's default spot, so the balanced
 * default layout holds until the owner deliberately moves something.
 *
 * The same component renders at 1080 pixels wide on the export stage, so
 * html-to-image captures exactly what the screen shows, one to one.
 */
export default function EditableSlideCard({
  slide,
  className = "",
  refEl,
  onClick,
  onMoveElement,
}: {
  slide: EditableSlide;
  className?: string;
  refEl?: (el: HTMLDivElement | null) => void;
  onClick?: () => void;
  onMoveElement?: (elId: string, offsetX: number, offsetY: number) => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{ elId: string; startX: number; startY: number; startOffX: number; startOffY: number } | null>(null);

  useLayoutEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const update = () => setCardSize(node.getBoundingClientRect().width || 0);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const extendRef = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    if (refEl) refEl(el);
  };

  const handlePointerDown = (e: RPointerEvent<HTMLDivElement>, el: SlideElement) => {
    if (!onMoveElement) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { elId: el.id, startX: e.clientX, startY: e.clientY, startOffX: el.offsetX ?? 0, startOffY: el.offsetY ?? 0 };
    setSelectedId(el.id);
  };

  const handlePointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const node = rootRef.current;
    if (!d || !node) return;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const offX = clampOffset(d.startOffX + ((e.clientX - d.startX) / rect.width) * 100);
    const offY = clampOffset(d.startOffY + ((e.clientY - d.startY) / rect.height) * 100);
    onMoveElement?.(d.elId, Math.round(offX * 10) / 10, Math.round(offY * 10) / 10);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const elementTransform = (el: SlideElement): CSSProperties | undefined => {
    const ox = el.offsetX ?? 0;
    const oy = el.offsetY ?? 0;
    if ((!ox && !oy) || !cardSize) return undefined;
    return { transform: `translate3d(${(cardSize * ox) / 100}px, ${(cardSize * oy) / 100}px, 0)`, position: "relative", zIndex: 2 };
  };

  const renderElement = (el: SlideElement) => {
    const selected = selectedId === el.id;
    return (
      <div
        key={el.id}
        role={el.role}
        onPointerDown={(e) => handlePointerDown(e, el)}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(el.id);
        }}
        title={onMoveElement ? "Drag to reposition" : undefined}
        className={`${roleClassName(el.role)} ${onMoveElement ? "cursor-move select-none touch-none" : ""} ${selected ? "outline outline-2 outline-dashed outline-[#c8a24b] rounded-sm" : ""}`}
        style={{ textAlign: el.align, color: elementColor(el, slide.background), ...elementTransform(el) }}
      >
        {el.text}
      </div>
    );
  };

  const light = isLightBackground(slide.background);
  const rule = borderColor(slide.border);
  // The name mark: John's name and handle, small, bottom right, on every slide.
  const markColor = light ? PALETTE.navy : PALETTE.gold;
  const elements = slide.elements.filter((e) => e.role !== "brand");

  return (
    <div
      ref={extendRef}
      onPointerDown={() => setSelectedId(null)}
      onClick={onClick}
      style={{ ...slideBackgroundStyle(slide), aspectRatio: "1 / 1" }}
      data-slide-kind={slide.kind}
      // A CSS size container: every text size inside is in cqw (1% of the
      // card's full width), so the card reads the same at phone width, desktop
      // width, and at 1080 on the export stage.
      className={`relative w-full rounded-xl border border-[#24364f] flex flex-col overflow-hidden [container-type:inline-size] ${className}`}
    >
      {rule && <div aria-hidden="true" data-slide-border={slide.border} className="absolute pointer-events-none z-[1]" style={{ inset: "3cqw", border: `0.7cqw solid ${rule}` }} />}
      <div className="relative z-[2] flex flex-col h-full min-h-0 overflow-hidden p-[7cqw] pb-[9cqw]">
        {slide.kind === "content" ? (
          <div className="flex-1 flex flex-col justify-center gap-[2.4cqw] min-h-0 overflow-hidden">{elements.map(renderElement)}</div>
        ) : (
          <>
            <div className="shrink-0 flex flex-col justify-center gap-[1.4cqw] min-h-0">{elements.filter((e) => e.vpos === "top").map(renderElement)}</div>
            <div className="flex-1 flex flex-col justify-center gap-[2cqw] min-h-0 overflow-hidden py-[1.9cqw]">{elements.filter((e) => e.vpos === "middle").map(renderElement)}</div>
            <div className="shrink-0 flex flex-col justify-center gap-[0.7cqw] min-h-0">{elements.filter((e) => e.vpos === "bottom").map(renderElement)}</div>
          </>
        )}
      </div>
      <div aria-hidden="true" data-name-mark className="absolute z-[3] pointer-events-none select-none text-right leading-tight" style={{ right: "5.5cqw", bottom: "4.2cqw", color: markColor }}>
        <span className="block font-display font-bold text-[2.3cqw] tracking-wide">{BRAND_NAME}</span>
        <span className="block font-body text-[1.8cqw] tracking-wider opacity-85">{BRAND_HANDLE}</span>
      </div>
    </div>
  );
}
