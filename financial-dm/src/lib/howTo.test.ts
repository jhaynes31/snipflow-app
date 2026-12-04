import { describe, expect, test } from "bun:test";
import { HOW_TO_GROUPS, HOW_TO_TOPICS, neighbours, searchTopics, topicById } from "./howTo";

describe("How To index", () => {
  test("every topic has a unique id, a known group, and a title", () => {
    const ids = HOW_TO_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of HOW_TO_TOPICS) {
      expect(HOW_TO_GROUPS).toContain(t.group);
      expect(t.title.length).toBeGreaterThan(3);
    }
    expect(HOW_TO_TOPICS.filter((t) => t.group === "Making content").length).toBeGreaterThanOrEqual(4);
  });

  test("search matches titles, groups, and John's words; every typed word must hit", () => {
    expect(searchTopics("").length).toBe(HOW_TO_TOPICS.length);
    expect(searchTopics("export").map((t) => t.id)).toContain("content-carousels");
    expect(searchTopics("camera record").map((t) => t.id)).toEqual(["record-studio"]);
    expect(searchTopics("password").map((t) => t.id)).toEqual(["settings-password"]);
    expect(searchTopics("making content").every((t) => t.group === "Making content")).toBe(true);
    expect(searchTopics("zzzz nothing").length).toBe(0);
  });

  test("lookup and neighbours", () => {
    expect(topicById("settings-brand")?.group).toBe("Settings");
    expect(topicById("nope")).toBeUndefined();
    const first = HOW_TO_TOPICS[0];
    expect(neighbours(first.id).prev).toBeUndefined();
    expect(neighbours(first.id).next?.id).toBe(HOW_TO_TOPICS[1].id);
    expect(neighbours(HOW_TO_TOPICS[HOW_TO_TOPICS.length - 1].id).next).toBeUndefined();
  });
});
