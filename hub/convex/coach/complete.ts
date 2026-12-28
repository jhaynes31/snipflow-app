"use node";

import Anthropic from "@anthropic-ai/sdk";
import { CONTINUE_NUDGE, joinContinuation, trimToSentence } from "./finish";

export type Completion = { kind: "refusal" } | { kind: "text"; text: string; cut: boolean };

/** The visible text of a response, thinking blocks left out. */
export function textOf(response: Anthropic.Message): string {
  return response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

/**
 * One model call that always comes back finished. If the reply hits the
 * output cap (thinking and words share it), ask once for the rest, with the
 * cut-off text as the assistant's own turn, and stitch the halves. If even
 * that runs out, trim to the last whole sentence rather than hand back a
 * fragment. A refusal is reported as such so each caller keeps its own words.
 */
export async function completeText(client: Anthropic, params: Anthropic.MessageCreateParamsNonStreaming): Promise<Completion> {
  const first = await client.messages.create(params);
  if (first.stop_reason === "refusal") return { kind: "refusal" };
  const text = textOf(first);
  if (first.stop_reason !== "max_tokens") return { kind: "text", text, cut: false };
  console.warn("coach: reply hit max_tokens, asking for the rest", { max_tokens: params.max_tokens, output_tokens: first.usage.output_tokens });
  if (!text) return { kind: "text", text, cut: true };
  const more = await client.messages.create({
    ...params,
    messages: [...params.messages, { role: "assistant", content: text }, { role: "user", content: CONTINUE_NUDGE }],
  });
  if (more.stop_reason === "refusal") return { kind: "text", text: trimToSentence(text), cut: true };
  const joined = joinContinuation(text, textOf(more));
  if (more.stop_reason === "max_tokens") return { kind: "text", text: trimToSentence(joined), cut: true };
  return { kind: "text", text: joined, cut: false };
}
