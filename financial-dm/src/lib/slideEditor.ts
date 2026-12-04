import type { CSSProperties } from "react";
import { BRAND_HANDLE, BRAND_TAGLINE, PALETTE } from "./brand";
import type { CtaPlacement } from "./cta";

/**
 * Shared editable slide model for the carousel tool.
 *
 * Every slide is described by an ordered list of text elements, each with
 * its own horizontal alignment and vertical placement zone. A background id
 * picks a flat brand color and a border id picks a simple solid rule. This
 * same model renders the on screen cards, the 1080 by 1080 PNG export, and
 * the saved representation in the database.
 *
 * Brand rules: navy, gold, and green only. Never pink, lavender, light
 * blue, yellow, or orange. The name mark is drawn by the card itself on
 * every slide, so no slide needs a brand text element.
 */

export type SlideKind = "cover" | "content" | "closing";
export type ElementRole = "brand" | "tag" | "heading" | "body" | "custom";
export type HAlign = "left" | "center" | "right";
export type VPos = "top" | "middle" | "bottom";

export interface SlideElement {
  id: string;
  role: ElementRole;
  text: string;
  align: HAlign;
  vpos: VPos;
  /** Optional drag offset as a percentage of the slide's width and height. */
  offsetX?: number;
  offsetY?: number;
  /** Optional text color chosen by the owner (a hex value); otherwise the palette decides. */
  color?: string;
}

export interface EditableSlide {
  kind: SlideKind;
  background: string;
  /** Data URL of an uploaded picture (used alongside a "custom-" background id). */
  backgroundImage?: string;
  /** A solid color rule inset from the edge, or none. */
  border?: SlideBorderId;
  elements: SlideElement[];
}

export interface BackgroundOption {
  id: string;
  label: string;
  light: boolean;
  style: CSSProperties;
}

// ── Backgrounds: flat brand colors ──────────────────────────────────

export const BACKGROUNDS: BackgroundOption[] = [
  { id: "navy", label: "Navy", light: false, style: { background: PALETTE.navy } },
  { id: "navy-deep", label: "Deep navy", light: false, style: { background: PALETTE.navyDeep } },
  { id: "navy-panel", label: "Slate navy", light: false, style: { background: PALETTE.navyPanel } },
  { id: "navy-fade", label: "Navy fade", light: false, style: { background: `linear-gradient(170deg, ${PALETTE.navyPanel} 0%, ${PALETTE.navy} 60%, ${PALETTE.navyDeep} 100%)` } },
  { id: "green", label: "Green", light: false, style: { background: PALETTE.greenDeep } },
  { id: "green-fade", label: "Green fade", light: false, style: { background: `linear-gradient(170deg, ${PALETTE.green} 0%, ${PALETTE.greenDeep} 70%)` } },
  { id: "gold", label: "Gold", light: true, style: { background: PALETTE.gold } },
  { id: "cream", label: "Cream", light: true, style: { background: PALETTE.cream } },
];

export const DEFAULT_BACKGROUND = "navy";
/** New decks start with the thin gold rule; John can switch or remove it per slide. */
export const DEFAULT_BORDER: SlideBorderId = "gold";

/** Older saved decks point at the retired names; each maps to the nearest brand color. */
const LEGACY_BACKGROUNDS: Record<string, string> = {
  "steel-gold": "navy-fade",
  "gold-glow": "navy-fade",
  "dark-slate": "navy-panel",
  "deep-blue": "navy-deep",
  "gold-fade": "navy-fade",
  parchment: "cream",
  "brass-vein": "navy-deep",
  titanium: "navy-panel",
  "emerald-vale": "green",
  "wine-cellar": "navy-deep",
  "obsidian-grotto": "navy-deep",
  "marble-hall": "cream",
};

/** Prefix for user-uploaded custom background ids. */
export const CUSTOM_BG_PREFIX = "custom-";

export function isCustomBackground(id: string): boolean {
  return id.startsWith(CUSTOM_BG_PREFIX);
}

/** A user-uploaded custom background surfaced in the picker. */
export interface CustomBackground {
  id: string;
  label: string;
  image: string; // data URL
}

/** Collect distinct custom backgrounds referenced by a deck, so the picker can offer them again. */
export function collectCustomBackgrounds(deck: EditableSlide[]): CustomBackground[] {
  const map = new Map<string, string>();
  (deck || []).forEach((s) => {
    if (isCustomBackground(s.background) && s.backgroundImage) map.set(s.background, s.backgroundImage);
  });
  return Array.from(map.entries()).map(([id, image]) => ({ id, label: "Your image", image }));
}

export function backgroundStyle(id?: string): CSSProperties {
  return (BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0]).style;
}

export function isLightBackground(id?: string): boolean {
  // Unknown or custom backgrounds default to dark so light text stays legible.
  if (!id || isCustomBackground(id)) return false;
  return BACKGROUNDS.find((b) => b.id === id)?.light ?? false;
}

/** Resolve the CSS for a slide background: an uploaded picture (cover) or a flat brand color. */
export function backgroundStyleFor(background: string, image?: string): CSSProperties {
  if (isCustomBackground(background) && image) {
    return { backgroundImage: `url(${image})`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundColor: PALETTE.navy };
  }
  return backgroundStyle(background);
}

export function slideBackgroundStyle(slide: EditableSlide): CSSProperties {
  return backgroundStyleFor(slide.background, slide.backgroundImage);
}

// ── Borders: simple solid rules ─────────────────────────────────────

export const SLIDE_BORDERS = [
  { id: "gold", label: "Gold", color: PALETTE.gold },
  { id: "green", label: "Green", color: PALETTE.green },
  { id: "cream", label: "Cream", color: PALETTE.cream },
  { id: "navy", label: "Navy", color: PALETTE.navy },
] as const;
export type SlideBorderId = (typeof SLIDE_BORDERS)[number]["id"];

export function isSlideBorder(v: unknown): v is SlideBorderId {
  return SLIDE_BORDERS.some((b) => b.id === v);
}

export function borderColor(id?: string): string | undefined {
  return SLIDE_BORDERS.find((b) => b.id === id)?.color;
}

// ── Text colors ─────────────────────────────────────────────────────

const DARK_PALETTE: Record<ElementRole, string> = {
  brand: PALETTE.gold,
  tag: PALETTE.gold,
  heading: PALETTE.cream,
  body: PALETTE.text,
  custom: PALETTE.cream,
};

const LIGHT_PALETTE: Record<ElementRole, string> = {
  brand: PALETTE.navy,
  tag: PALETTE.greenDeep,
  heading: PALETTE.navy,
  body: PALETTE.ink,
  custom: PALETTE.navy,
};

export function elementColor(el: SlideElement, backgroundId?: string): string {
  if (el.color && isHexColor(el.color)) return el.color;
  const palette = isLightBackground(backgroundId) ? LIGHT_PALETTE : DARK_PALETTE;
  return palette[el.role] ?? palette.heading;
}

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

/** Quick picks for text color, all inside the brand palette. "Auto" (undefined) restores the palette. */
export const TEXT_COLOR_PRESETS: Array<{ id: string; label: string; value?: string }> = [
  { id: "auto", label: "Auto" },
  { id: "white", label: "White", value: "#ffffff" },
  { id: "cream", label: "Cream", value: PALETTE.cream },
  { id: "gold", label: "Gold", value: PALETTE.gold },
  { id: "green", label: "Green", value: "#7fd08a" },
  { id: "navy", label: "Navy", value: PALETTE.navy },
  { id: "black", label: "Black", value: "#000000" },
];

/**
 * Text sizes are container query units (cqw: 1% of the slide's width), so
 * the phone preview, the desktop preview, and the 1080 export all show the
 * same proportions. Headings in Playfair Display, body text in Lora.
 */
export function roleClassName(role: ElementRole): string {
  switch (role) {
    case "brand":
      return "uppercase tracking-widest text-[1.65cqw] font-body whitespace-nowrap overflow-hidden";
    case "tag":
      return "uppercase tracking-widest text-[2.2cqw] font-body whitespace-nowrap overflow-hidden";
    case "heading":
      return "font-display font-bold text-[6.2cqw] leading-snug break-words line-clamp-4 overflow-hidden";
    case "body":
      return "font-body text-[4cqw] leading-[1.5] break-words line-clamp-[10] overflow-hidden";
    case "custom":
      return "font-body font-semibold text-[3.4cqw] leading-snug break-words line-clamp-[8] overflow-hidden";
  }
}

// ── Building / parsing decks ────────────────────────────────────────

let uidCounter = 0;
export function uid(): string {
  uidCounter += 1;
  return `el${Date.now().toString(36)}${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function makeElement(role: ElementRole, text: string, align: HAlign = "center", vpos: VPos = "middle"): SlideElement {
  return { id: uid(), role, text, align, vpos };
}

interface ContentSource {
  title: string;
  fact: string;
  slides?: Array<{ heading: string; body: string }>;
  callToAction: string;
  /** Heading for the final slide; "Follow for more" when missing. */
  ctaHeading?: string;
}

/** What goes on the final slide beside the handle. */
export interface CtaSlideText {
  heading: string;
  body: string;
}

export const FOLLOW_HEADING = "Follow for more";

/** The final slide: Follow for more, the handle, and the chosen call to action line when there is one. It borrows the look of a neighbour. */
function makeCtaSlide(cta: CtaSlideText, like?: EditableSlide): EditableSlide {
  const elements: SlideElement[] = [
    makeElement("heading", cta.heading || FOLLOW_HEADING, "center", "middle"),
    makeElement("tag", BRAND_HANDLE, "center", "middle"),
  ];
  if (cta.body) elements.push(makeElement("body", cta.body, "center", "middle"));
  else elements.push(makeElement("body", `A new money idea broken down every day. ${BRAND_TAGLINE}.`, "center", "middle"));
  return { kind: "closing", background: like?.background ?? DEFAULT_BACKGROUND, backgroundImage: like?.backgroundImage, border: like?.border, elements };
}

/** Positions of the closing slides in a deck. */
export function ctaSlideIndexes(deck: EditableSlide[]): number[] {
  return deck.map((s, i) => (s.kind === "closing" ? i : -1)).filter((i) => i >= 0);
}

/**
 * Put the closing slide where it is wanted: at the end (the usual), halfway
 * through, both, or nowhere. Existing closing slides are replaced; the cover
 * and content slides, with all their edits, stay put.
 */
export function applyCtaSlides(deck: EditableSlide[], placement: CtaPlacement, cta: CtaSlideText): EditableSlide[] {
  const kept = deck.filter((s) => s.kind !== "closing");
  if (placement === "none") return kept;
  const contentIdx = kept.map((s, i) => (s.kind === "content" ? i : -1)).filter((i) => i >= 0);
  const out = [...kept];
  if (placement === "end" || placement === "both") out.push(makeCtaSlide(cta, kept[kept.length - 1]));
  if (placement === "middle" || placement === "both") {
    const half = Math.ceil(contentIdx.length / 2);
    const at = contentIdx.length ? contentIdx[half - 1] + 1 : kept.length;
    if (!(placement === "both" && at === kept.length)) out.splice(at, 0, makeCtaSlide(cta, kept[at - 1]));
  }
  return out;
}

/**
 * Build the full editable deck (cover, content, final Follow for more slide)
 * from a generated carousel. This is the canonical, editable representation
 * used for rendering and saving.
 */
export function buildEditableDeck(src: ContentSource, placement: CtaPlacement = "end"): EditableSlide[] {
  const total = (src.slides || []).length;
  const deck: EditableSlide[] = [
    {
      kind: "cover",
      background: DEFAULT_BACKGROUND,
      border: DEFAULT_BORDER,
      elements: [makeElement("tag", BRAND_TAGLINE, "center", "top"), makeElement("heading", src.title, "center", "middle"), makeElement("body", `${src.fact}`, "center", "middle")],
    },
  ];
  (src.slides || []).forEach((s, i) => {
    const elements: SlideElement[] = [makeElement("tag", `${i + 1} of ${total}`, "center", "top"), makeElement("heading", s.heading, "center", "top")];
    if (s.body) elements.push(makeElement("body", s.body, "center", "middle"));
    deck.push({ kind: "content", background: DEFAULT_BACKGROUND, border: DEFAULT_BORDER, elements });
  });
  return applyCtaSlides(deck, placement, { heading: src.ctaHeading ?? "", body: src.callToAction });
}

/**
 * Parse the slides TEXT column back into an editable deck. Three shapes are
 * read: the current one (slides with elements and a border), the old themed
 * one (texture and frame ids, dropped), and the oldest (plain heading and
 * body pairs, rebuilt into a full deck).
 */
export function parseSavedDeck(raw: unknown, src: ContentSource): EditableSlide[] {
  if (!raw) return buildEditableDeck(src);
  let arr: unknown;
  try {
    arr = JSON.parse(String(raw));
  } catch {
    return buildEditableDeck(src);
  }
  if (!Array.isArray(arr) || arr.length === 0) return buildEditableDeck(src);
  const first = arr[0] as Record<string, unknown> | undefined;
  if (first && Array.isArray(first.elements)) {
    return (arr as EditableSlide[]).map(normalizeSlide).filter((s): s is EditableSlide => Boolean(s && s.elements.length > 0));
  }
  const content = (arr as Array<Record<string, unknown>>).map((s) => ({ heading: String(s?.heading ?? ""), body: String(s?.body ?? "") })).filter((s) => s.heading || s.body);
  return buildEditableDeck({ ...src, slides: content });
}

function normalizeBackground(id: unknown): string {
  const s = String(id ?? "");
  if (BACKGROUNDS.some((b) => b.id === s)) return s;
  if (LEGACY_BACKGROUNDS[s]) return LEGACY_BACKGROUNDS[s];
  if (isCustomBackground(s)) return s;
  return DEFAULT_BACKGROUND;
}

function normalizeSlide(s: EditableSlide & { themeBorder?: string }): EditableSlide | null {
  if (!s || !Array.isArray(s.elements)) return null;
  const kind: SlideKind = s.kind === "content" || s.kind === "closing" ? s.kind : "cover";
  const elements = s.elements
    .map((e): SlideElement | null =>
      e && typeof e.text === "string"
        ? {
            id: e.id || uid(),
            role: (["brand", "tag", "heading", "body", "custom"].includes(e.role) ? e.role : "custom") as ElementRole,
            text: e.text,
            align: (["left", "center", "right"].includes(e.align) ? e.align : "center") as HAlign,
            vpos: (["top", "middle", "bottom"].includes(e.vpos) ? e.vpos : "middle") as VPos,
            offsetX: typeof e.offsetX === "number" && Number.isFinite(e.offsetX) ? e.offsetX : undefined,
            offsetY: typeof e.offsetY === "number" && Number.isFinite(e.offsetY) ? e.offsetY : undefined,
            color: isHexColor(e.color) ? e.color : undefined,
          }
        : null,
    )
    // The card draws the name mark itself now; old brand text elements are dropped.
    .filter((e): e is SlideElement => e !== null && e.role !== "brand");
  return {
    kind,
    background: normalizeBackground(s.background),
    backgroundImage: typeof s.backgroundImage === "string" && s.backgroundImage ? s.backgroundImage : undefined,
    border: isSlideBorder(s.border) ? s.border : undefined,
    elements,
  };
}

/** Serialize an editable deck for storage in the slides TEXT column. */
export function serializeDeck(deck: EditableSlide[]): string {
  return JSON.stringify(deck || []);
}

/** Extract plain heading and body pairs (used for the plain text export). */
export function deckSummaries(deck: EditableSlide[]): Array<{ heading: string; body: string }> {
  return (deck || []).map((s) => ({
    heading: s.elements.find((e) => e.role === "heading")?.text ?? "",
    body: s.elements.find((e) => e.role === "body")?.text ?? "",
  }));
}

// ── Export shape ────────────────────────────────────────────────────

/** Every slide is a 1080 by 1080 square. The type stays so older callers still compile. */
export type SlideAspect = "1:1";
export const DEFAULT_SLIDE_ASPECT: SlideAspect = "1:1";
export function aspectRatioCss(_v?: SlideAspect): string {
  return "1 / 1";
}
