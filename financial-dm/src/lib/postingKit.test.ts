import { describe, expect, test } from "bun:test";
import { EDUCATION_DISCLAIMER } from "./brand";
import { buildPostingKit, youtubeTags, youtubeTitle } from "./postingKit";

describe("posting kit", () => {
  const kit = buildPostingKit({ title: "Your First Pay Stub", caption: "Gross is what you earned.\n\nNet is what you keep.", callToAction: "Follow for tomorrow.", hashtags: ["#MoneyBrokenDown", "#PayStub"] });

  test("TikTok caption carries the caption, the call to action, the hashtags, and the disclaimer", () => {
    expect(kit.tiktokCaption.startsWith("Gross is what you earned.")).toBe(true);
    expect(kit.tiktokCaption).toContain("Follow for tomorrow.");
    expect(kit.tiktokCaption).toContain("#MoneyBrokenDown #PayStub");
    expect(kit.tiktokCaption.endsWith(EDUCATION_DISCLAIMER)).toBe(true);
  });

  test("YouTube title stays under 100 characters and carries the name", () => {
    expect(kit.youtubeTitle).toBe("Your First Pay Stub | John Haynes");
    expect(youtubeTitle("x".repeat(120)).length).toBeLessThanOrEqual(100);
    expect(youtubeTitle("")).toContain("John Haynes");
  });

  test("YouTube description links the channels and ends with the disclaimer; tags drop the # signs", () => {
    expect(kit.youtubeDescription).toContain("@johnhaynesmoney");
    expect(kit.youtubeDescription).toContain("tiktok.com");
    expect(kit.youtubeDescription.endsWith(EDUCATION_DISCLAIMER)).toBe(true);
    expect(youtubeTags(["#MoneyBrokenDown", "#PayStub"])).toBe("money broken down, personal finance, pay stub");
  });

  test("an empty call to action leaves no blank gap", () => {
    const k = buildPostingKit({ title: "T", caption: "C", callToAction: "", hashtags: ["#A"] });
    expect(k.tiktokCaption).toBe(`C\n\n#A\n\n${EDUCATION_DISCLAIMER}`);
  });
});
