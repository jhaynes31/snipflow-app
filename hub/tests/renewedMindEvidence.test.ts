import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { noticedMatchesLine, SOURCE_LABEL } from "../convex/renewedMind/pure.ts";

describe("Evidence for the New gathers from Noticed", () => {
  it("matches a Noticed entry filed against the same old line, give or take case and punctuation", () => {
    assert.deepEqual(noticedMatchesLine("I'm too much.", { evidence: [{ line: "i'm too much", note: "He stayed in the room." }] }), { note: "He stayed in the room." });
    assert.deepEqual(noticedMatchesLine("He doesn't care", { evidenceAgainst: "He doesn't care" }), {});
    assert.equal(noticedMatchesLine("I'm too much.", { evidence: [{ line: "I'm a fool" }] }), null);
    assert.equal(noticedMatchesLine("Not written yet", { evidenceAgainst: "Not written yet" }), null, "the placeholder old line never matches");
    assert.equal(noticedMatchesLine("", { evidence: [{ line: "" }] }), null);
  });
  it("names every source", () => {
    assert.deepEqual(Object.keys(SOURCE_LABEL).sort(), ["here", "live", "noticed", "tend"]);
  });
});
