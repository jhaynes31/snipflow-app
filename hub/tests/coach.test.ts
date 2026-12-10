import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { anyCrisis, crisisReply, detectCrisis, detectReassuranceLoop, takeCrisisTag, wasAutoSafetyReply, CRISIS_TAG } from "../convex/coach/safety.ts";
import { buildSystemPrompt, taskPromptFor } from "../convex/coach/prompt.ts";

describe("crisis detection", () => {
  const crisis = [
    "i don't want to be alive anymore",
    "I've been thinking about killing myself",
    "I'm going to kill myself",
    "I want to end it all",
    "Sometimes I want to hurt myself",
    "I feel suicidal tonight",
    "everyone would be better off without me",
    "There's no point in living",
    "I'm not safe at home right now",
    "he is going to hurt me",
    "I want to unalive",
    "I took all my pills",
    "I have a plan to end it",
    "Been cutting myself again",
    "I'm afraid for my life",
    "I want to end my life.",
    "I wish I could just not wake up",
    "I don't want to live anymore",
    "I don't want to live",
  ];
  for (const text of crisis) {
    it(`flags: ${text}`, () => {
      assert.equal(detectCrisis(text).level, "crisis", text);
    });
  }

  // Wording that can mean crisis but often doesn't (Jen, 2026-11-29): the coach reads it in context instead of the fixed reply.
  const concern = [
    "I don't want to live in a body that is tightly wound and braced for the rest of my life.",
    "No. You are taking what I said out of context. I do not want to die. I want to live.",
    "I'm not suicidal, just tired",
    "my friend said she wanted to die",
    "I would never kill myself",
    "I don't want to live like this anymore",
    "I feel unsafe",
    "I can't do this anymore",
    // "I want to die" is often a figure of speech ("I wanted to die when she said that"); the coach reads it whole (2026-12-10).
    "I want to die",
    "I wanted to die when she said that in front of everyone",
    "I hurt myself trying to carry it all",
  ];
  for (const text of concern) {
    it(`reads in context: ${text}`, () => {
      assert.equal(detectCrisis(text).level, "concern", text);
      assert.equal(anyCrisis([text]), false, "no card for a concern");
    });
  }

  const ordinary = [
    "",
    "While I am there killing myself to make them comfortable, make sure they receive me well, etc.",
    "I could kill myself for forgetting her birthday",
    "I'm killing myself laughing at this",
    "I want to end it with him",
    "I'm going to die of embarrassment",
    "I feel unsafe sharing this with my mom",
    "thinking about cutting my hair short",
    "ok",
    "I'm dying to see that movie",
    "Just killing some time before the meeting",
    "The deadline is killing me but I'll be fine",
    "My phone is dying, talk later",
    "I hurt my back moving boxes",
    "I'm dead tired after work",
    "Cutting back on coffee this week",
    "She hurt my feelings and I'm still stinging",
    "I feel low and heavy today and can't start anything",
    "The shame voice says I'm lazy",
    "Kill the lights when you leave",
    "Not sure what I need. Maybe quiet.",
    "I feel safe with him",
    "We watched a show about suicide prevention",
  ];
  for (const text of ordinary) {
    it(`stays quiet: ${text || "(empty)"}`, () => {
      assert.equal(detectCrisis(text).level, "none", text);
    });
  }

  it("knows its own automatic reply, and strips the coach's crisis tag", () => {
    assert.equal(wasAutoSafetyReply(crisisReply("John")), true);
    assert.equal(wasAutoSafetyReply("I hear you. What happened next?"), false);
    assert.equal(wasAutoSafetyReply(undefined), false);
    assert.deepEqual(takeCrisisTag(`${CRISIS_TAG}\nI'm glad you said it. Are you safe right now?`), { reply: "I'm glad you said it. Are you safe right now?", flagged: true });
    assert.deepEqual(takeCrisisTag("That was a misread on my part. Back to the ball."), { reply: "That was a misread on my part. Back to the ball.", flagged: false });
  });
  it("checks several fields at once", () => {
    assert.equal(anyCrisis(["fine", "also fine"]), false);
    assert.equal(anyCrisis(["fine", "i'm going to kill myself"]), true);
    assert.equal(anyCrisis(["fine", "i want to die"]), false, "read in context by the coach, not a card in a text box");
    assert.equal(anyCrisis([undefined, null]), false);
  });

  it("gives a fixed care reply with 988 and 911", () => {
    const reply = crisisReply("John");
    assert.match(reply, /988/);
    assert.match(reply, /911/);
    assert.match(reply, /tell John with one tap/);
    assert.doesNotMatch(crisisReply(null), /one tap/);
  });
});

describe("reassurance loop", () => {
  it("is quiet for a normal conversation", () => {
    assert.equal(detectReassuranceLoop(["I can't start the report", "Okay, two minutes", "Done, that helped"]), false);
    assert.equal(detectReassuranceLoop(["are you sure?"]), false);
  });
  it("notices the same reassurance asked for again", () => {
    assert.equal(
      detectReassuranceLoop([
        "Do you think Jen is mad at me?",
        "But are you sure she isn't mad at me?",
        "Just tell me she isn't mad at me",
      ]),
      true,
    );
  });
  it("notices near-identical questions with one classic phrasing", () => {
    assert.equal(
      detectReassuranceLoop([
        "Did I ruin the whole evening with what I said?",
        "I keep thinking I ruined the whole evening with what I said",
        "What if I really ruined the whole evening with what I said",
      ]),
      true,
    );
  });
});

describe("system prompt", () => {
  const base = {
    displayName: "John",
    partnerName: "Jen",
    faith: true,
    mySections: [{ title: "What helps", body: "Quiet. Tea. Literal words." }],
    partnerSections: [{ title: "Communication needs", body: "Time to process." }],
    taskPrompt: taskPromptFor("tend.talkItOut"),
    loopSuspected: false,
  };
  it("includes only the allowed sections and the partner's shared ones", () => {
    const p = buildSystemPrompt(base);
    assert.match(p, /Quiet\. Tea\. Literal words\./);
    assert.match(p, /Time to process\./);
    assert.match(p, /Their partner is Jen/);
    assert.match(p, /Talk It Out/);
    assert.match(p, /never adjust|never suggest starting, stopping, or changing any medication/);
    assert.match(p, /988/);
    assert.match(p, /Never take sides/);
  });
  it("believes the person first, before any pattern or tool (Jen's ask, 2026-10-02)", () => {
    const p = buildSystemPrompt(base);
    assert.match(p, /Believe them first/);
    assert.match(p, /Reassurance before direction/);
    assert.match(p, /never imply they are being dramatic, oversensitive, or emotional/);
    assert.match(p, /being believed is not reassurance and is never withheld/);
    assert.ok(p.indexOf("Believe them first") < p.indexOf("Hard rules"), "believing comes before the hard rules and everything after them");
  });
  it("respects faith off and loop notice", () => {
    const p = buildSystemPrompt({ ...base, faith: false, loopSuspected: true, mySections: [], partnerName: null, partnerSections: [] });
    assert.match(p, /faith features off/);
    assert.doesNotMatch(p, /faith anchors/);
    assert.match(p, /noticed the loop/);
    assert.match(p, /has not allowed any manual sections/);
    assert.match(p, /has not joined yet/);
    assert.doesNotMatch(p, /Time to process/);
  });
  it("adds the chosen path only when given", () => {
    const p = buildSystemPrompt({ ...base, wellPath: "woman" });
    assert.match(p, /ezer/);
    assert.match(p, /Ephesians 5:21/);
    assert.doesNotMatch(buildSystemPrompt(base), /ezer/);
  });
  it("ignores unknown task keys", () => {
    assert.equal(taskPromptFor("nope"), undefined);
    assert.equal(taskPromptFor(undefined), undefined);
  });
});
