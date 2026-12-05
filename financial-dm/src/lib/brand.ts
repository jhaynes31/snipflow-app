/**
 * Brand settings: the one place John's name, tagline, handle, links, fixed
 * script lines, posting rhythm, and colors live. Every page, prompt, caption,
 * and export reads from here, so changing a value here changes it everywhere.
 *
 * Client safe (no secrets, no database). Edit the values and redeploy.
 */

export const BRAND_NAME = "John Haynes";
export const BRAND_TAGLINE = "Money, Broken Down";
/** The handle on TikTok and YouTube, with the @. */
export const BRAND_HANDLE = "@johnhaynesmoney";

/**
 * The site's own domain, without https. The old domain is being dropped and
 * the new one is not chosen yet, so links fall back to the address the
 * browser is on. Set this once the new domain exists.
 */
export const BRAND_DOMAIN = "";

export const SOCIAL_LINKS = {
  tiktok: { label: "TikTok", url: "https://www.tiktok.com/@johnhaynesmoney" },
  youtube: { label: "YouTube", url: "https://www.youtube.com/@johnhaynesmoney" },
  /** Placeholder until John shares his LinkedIn address. */
  linkedin: { label: "LinkedIn", url: "https://www.linkedin.com/in/TODO-john-haynes" },
} as const;

export type SocialId = keyof typeof SOCIAL_LINKS;

/** Fixed lines in every video. The hook comes first, then the opener; the sign off is always last. */
export const SCRIPT_OPENER = "I'm John, let's break this down.";
export const SCRIPT_SIGNOFF = "That's money, broken down. See you tomorrow.";

/** One line of what people get here, for the landing page and bios. */
export const BRAND_PROMISE = "Plain answers to the money questions nobody taught you, one idea at a time.";

/** The education disclaimer that closes every caption and description. */
export const EDUCATION_DISCLAIMER = "Education, not personal financial advice. Your situation is yours; a licensed professional can look at the details.";

/**
 * The daily video mix (10 videos a day). Each key is a video format and the
 * value is how many of that format the Week Planner schedules per day.
 */
export const DAILY_FORMAT_MIX = {
  talking: 5,
  overlay: 3,
  freeflow: 2,
} as const;
export const VIDEOS_PER_DAY = Object.values(DAILY_FORMAT_MIX).reduce((a, b) => a + b, 0);
/** Carousels per day: the planner makes the low number and John can ask for more. */
export const CAROUSELS_PER_DAY = { min: 1, max: 2 } as const;
/** Topics used in the last N days are never planned again. */
export const TOPIC_REPEAT_WINDOW_DAYS = 90;
/** Target spoken length, in words, for a 1 to 3 minute video. */
export const SCRIPT_WORDS = { min: 150, max: 450, perMinute: 150 } as const;
/** At most this share of planned pieces may come from the insurance pillar. */
export const PROTECTION_MAX_SHARE = 0.1;

/**
 * The palette: navy, gold, and green. Never pink, lavender, light blue,
 * yellow, or orange anywhere in the app's output.
 */
export const PALETTE = {
  navy: "#0d1520",
  navyDeep: "#070c14",
  navyPanel: "#111a28",
  navyLine: "#24364f",
  gold: "#c8a24b",
  goldDeep: "#a98430",
  green: "#2f8f5b",
  greenDeep: "#1f6b43",
  cream: "#f4efe4",
  ink: "#1b2230",
  text: "#e8e4da",
  muted: "#9aa3b2",
} as const;

/** Words every generator flags before John posts. Warnings, never blocks. */
export const FLAG_WORDS = ["guaranteed", "risk-free", "best rate", "free money", "you will qualify", "no exam needed", "buy this stock", "this fund will", "you should invest in"];

/** The two public quizzes, by id. */
export const QUIZZES = {
  financial: { label: "Money Check-Up", path: "/wealth-check" },
  life_insurance: { label: "Life Insurance Check", path: "/quiz" },
} as const;
export type QuizId = keyof typeof QUIZZES;

/**
 * https://domain, or an empty string until the domain is set. Deliberately
 * the same answer on the server and in the browser, so pages never render
 * differently on each side. Links built from it are relative until then.
 */
export function siteOrigin(): string {
  return BRAND_DOMAIN ? `https://${BRAND_DOMAIN}` : "";
}

/** "John Haynes · @johnhaynesmoney", the small mark on every slide and caption. */
export const NAME_MARK = `${BRAND_NAME} · ${BRAND_HANDLE}`;
