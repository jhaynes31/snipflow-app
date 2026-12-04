import { BRAND_HANDLE, BRAND_NAME, EDUCATION_DISCLAIMER, SOCIAL_LINKS } from "./brand";

/**
 * The posting kit: the exact text John pastes when he posts. One place
 * builds it for every video and carousel, so the disclaimer and the
 * handle never go missing and TikTok and YouTube get the shape each wants.
 */

export interface PostingSource {
  title: string;
  caption: string;
  /** The chosen call to action line, or empty when John left it out. */
  callToAction?: string;
  hashtags: string[];
}

export interface PostingKit {
  tiktokCaption: string;
  youtubeTitle: string;
  youtubeDescription: string;
  /** Comma separated, no # signs, for YouTube's tags box. */
  youtubeTags: string;
}

const clean = (s: string | undefined) => (s || "").trim();

/** TikTok: the caption, the call to action, the hashtags, the disclaimer. */
export function tiktokCaption(src: PostingSource): string {
  return [clean(src.caption), clean(src.callToAction), src.hashtags.join(" "), EDUCATION_DISCLAIMER].filter(Boolean).join("\n\n");
}

/** YouTube titles cut off at 100 characters; keep the whole title readable. */
export function youtubeTitle(title: string): string {
  const t = clean(title) || `${BRAND_NAME}: ${"Money, broken down"}`;
  const full = t.length + BRAND_NAME.length + 3 <= 100 ? `${t} | ${BRAND_NAME}` : t;
  return full.length <= 100 ? full : `${full.slice(0, 97).replace(/\s+\S*$/, "")}...`;
}

/** YouTube: the caption, the call to action, where to find John, the hashtags, the disclaimer. */
export function youtubeDescription(src: PostingSource): string {
  const where = [`${BRAND_NAME} · ${BRAND_HANDLE}`, `TikTok: ${SOCIAL_LINKS.tiktok.url}`, `YouTube: ${SOCIAL_LINKS.youtube.url}`].join("\n");
  return [clean(src.caption), clean(src.callToAction), where, src.hashtags.join(" "), EDUCATION_DISCLAIMER].filter(Boolean).join("\n\n");
}

export function youtubeTags(hashtags: string[]): string {
  const tags = hashtags.map((h) => h.replace(/^#/, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()).filter(Boolean);
  return Array.from(new Set(["money broken down", "personal finance", ...tags])).join(", ");
}

export function buildPostingKit(src: PostingSource): PostingKit {
  return {
    tiktokCaption: tiktokCaption(src),
    youtubeTitle: youtubeTitle(src.title),
    youtubeDescription: youtubeDescription(src),
    youtubeTags: youtubeTags(src.hashtags),
  };
}
