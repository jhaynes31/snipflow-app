import { describe, expect, test } from "bun:test";
import { SCRIPT_OPENER, SCRIPT_SIGNOFF, VIDEOS_PER_DAY, DAILY_FORMAT_MIX } from "./brand";
import { LENGTHS, PILLARS, SERIES, SERIES_RULES, VIDEO_FORMATS, composeFullScript, estimateSeconds, formatRunTime, outlineText, prompterParts, voiceoverText, withinTarget, wordCount } from "./scriptFormats";

describe("script formats", () => {
  test("the daily mix adds up to ten videos and every format has a per day count", () => {
    expect(VIDEOS_PER_DAY).toBe(10);
    for (const f of VIDEO_FORMATS) expect(f.perDay).toBe(DAILY_FORMAT_MIX[f.id]);
    expect(VIDEO_FORMATS.reduce((t, f) => t + f.perDay, 0)).toBe(10);
  });

  test("every series has a structure rule and every pillar has a label", () => {
    for (const s of SERIES) expect(SERIES_RULES[s.id].length).toBeGreaterThan(40);
    expect(PILLARS.length).toBe(8);
    expect(PILLARS.find((p) => p.id === "protection")).toBeTruthy();
  });

  test("a script is hook, opener, body, optional call to action, sign off", () => {
    const full = composeFullScript({ hook: "Your first paycheck is smaller than you think.", body: "Here is why.", callToAction: "Follow for tomorrow." });
    expect(full.split("\n\n")).toEqual(["Your first paycheck is smaller than you think.", SCRIPT_OPENER, "Here is why.", "Follow for tomorrow.", SCRIPT_SIGNOFF]);
    expect(composeFullScript({ hook: "", body: "Body only." })).toBe(`${SCRIPT_OPENER}\n\nBody only.\n\n${SCRIPT_SIGNOFF}`);
    const parts = prompterParts({ hook: "Hook.", body: "Body." });
    expect(parts.hook).toBe("Hook.");
    expect(parts.body).toBe(`${SCRIPT_OPENER}\n\nBody.`);
    expect(parts.cta).toBe(SCRIPT_SIGNOFF);
  });

  test("run time follows the word count at 150 words a minute", () => {
    const words = Array.from({ length: 300 }, () => "word").join(" ");
    expect(wordCount(words)).toBe(300);
    expect(estimateSeconds(words)).toBe(120);
    expect(formatRunTime(120)).toBe("about 2 min");
    expect(formatRunTime(100)).toBe("about 1 min 40 sec");
    expect(formatRunTime(20)).toBe("under 30 sec");
    expect(formatRunTime(0)).toBe("no words yet");
    expect(withinTarget(60)).toBe(true);
    expect(withinTarget(200)).toBe(false);
    for (const l of LENGTHS) expect(withinTarget(l.minutes * 60)).toBe(true);
  });

  test("voiceover lines and outlines turn into readable text", () => {
    expect(voiceoverText([{ say: "One.", onScreen: "1", broll: "x" }, { say: " Two. ", onScreen: "2", broll: "y" }])).toBe("One.\n\nTwo.");
    expect(outlineText(["First", "Second"])).toBe("1. First\n2. Second");
  });
});
