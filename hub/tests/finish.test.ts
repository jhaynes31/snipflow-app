import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { endsCleanly, joinContinuation, trimToSentence } from "../convex/coach/finish.ts";

describe("endsCleanly", () => {
  it("accepts a finished sentence, with or without a closing quote", () => {
    assert.equal(endsCleanly("You were heard."), true);
    assert.equal(endsCleanly('She said "no."'), true);
    assert.equal(endsCleanly("Really?  "), true);
    assert.equal(endsCleanly("Try Ground Me [[tool:tend.ground]]"), true);
    assert.equal(endsCleanly(""), true);
  });
  it("rejects a fragment", () => {
    assert.equal(endsCleanly("So stop negotiating character and start as"), false);
    assert.equal(endsCleanly("It makes sense that you,"), false);
  });
});

describe("trimToSentence", () => {
  it("cuts a dangling fragment back to the last whole sentence", () => {
    assert.equal(
      trimToSentence("That was unfair, and it would hurt anyone. So stop negotiating character and start as"),
      "That was unfair, and it would hurt anyone.",
    );
  });
  it("leaves a finished reply alone", () => {
    assert.equal(trimToSentence("You were heard.\n\nOne step: text him first."), "You were heard.\n\nOne step: text him first.");
  });
  it("keeps a fragment whole when there is no earlier sentence to fall back to", () => {
    assert.equal(trimToSentence("So stop negotiating character and start as"), "So stop negotiating character and start as");
  });
  it("treats a sentence end before a line break as a boundary", () => {
    assert.equal(trimToSentence("First thing.\nSecond thing that never"), "First thing.");
  });
});

describe("joinContinuation", () => {
  it("drops the repeated tail when the model picks up by repeating its last words", () => {
    assert.equal(
      joinContinuation("So stop negotiating character and start as", "start asking for what you need. That is the whole step."),
      "So stop negotiating character and start asking for what you need. That is the whole step.",
    );
  });
  it("finishes a word cut in half", () => {
    assert.equal(joinContinuation("and start as", "asking for it."), "and start asking for it.");
  });
  it("does not treat a shared letter run as an overlap when it is not on a word boundary", () => {
    assert.equal(joinContinuation("you can pass", "assume the best."), "you can pass assume the best.");
  });
  it("joins with one space when nothing overlaps", () => {
    assert.equal(joinContinuation("It makes sense that you", "felt small in that room."), "It makes sense that you felt small in that room.");
  });
  it("strips a leading ellipsis or dash from the continuation", () => {
    assert.equal(joinContinuation("It makes sense that you", "…felt small."), "It makes sense that you felt small.");
  });
  it("handles an empty half", () => {
    assert.equal(joinContinuation("Whole reply.", ""), "Whole reply.");
    assert.equal(joinContinuation("", "Only the rest."), "Only the rest.");
  });
});
