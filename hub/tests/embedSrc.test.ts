import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { embedSrc } from "../core/embed/src.ts";

describe("the framed app's address", () => {
  it("has no trailing slash when the app's own route is empty, so nothing redirects inside the frame", () => {
    assert.equal(embedSrc("/fitness/app", [], { who: "her", session: "fascia" }), "/fitness/app?who=her&session=fascia");
    assert.equal(embedSrc("/fitness/app/", [], { who: "john" }), "/fitness/app?who=john");
    assert.equal(embedSrc("/love-and-release/app", [], {}), "/love-and-release/app");
  });
  it("keeps the app's route and the page's own query, with the hand-off on top", () => {
    assert.equal(embedSrc("/love-and-release/app", ["unhooked", "loop"], { who: "her" }, "?plan=1&who=john"), "/love-and-release/app/unhooked/loop?plan=1&who=her");
    assert.equal(embedSrc("/fitness/app", ["session", "a b"], { who: "her" }), "/fitness/app/session/a%20b?who=her");
  });
});
