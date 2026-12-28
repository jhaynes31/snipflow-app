"use node";

import Anthropic from "@anthropic-ai/sdk";
import { ConvexError, v } from "convex/values";
import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { buildSystemPrompt, COACH_MAX_TOKENS, COACH_MODEL, hearthVoiceFor, MENTOR_VOICE, taskPromptFor } from "./prompt";
import { completeText } from "./complete";
import { availablePaths, coachPathList } from "../paths";
import { availableTools, coachToolList } from "../toolIndex";
import { crisisReply, detectCrisis, detectReassuranceLoop, takeCrisisTag, wasAutoSafetyReply } from "./safety";

/**
 * The one shared coach service. Every module talks to the model through
 * here and nowhere else, so the character and the guardrails are the same
 * everywhere. The API key lives in Convex's environment, never in the
 * browser.
 */
export const send = action({
  args: {
    id: v.id("coachConversations"),
    message: v.string(),
    /** A key into TASK_PROMPTS, never raw prompt text. */
    task: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ reply: string; crisis: boolean; loop: boolean }> => {
    const message = args.message.trim();
    if (!message) throw new ConvexError("Write something first.");
    // Room to write (2026-09-29): long messages are the point in some rooms. Matches the boxes' limit.
    if (message.length > 20000) throw new ConvexError("That message is very long (max 20,000 characters). Try it in two parts.");

    const context = await ctx.runQuery(internal.coach.conversations.contextFor, { id: args.id });

    // Explicit crisis wording stops the normal flow before any model call. Wording that only might mean that
    // ("I don't want to live in a body that...", "I do not want to die") goes to the coach with a note to read it in context.
    const safety = detectCrisis(message);
    // If the coach's last message was the automatic safety reply, this one may be a correction: it always goes to the coach to read, never to the fixed reply again (Jen, 2026-12-10: "it doesn't matter what I say, I cannot get through").
    const last = context.messages[context.messages.length - 1];
    const corrected = last?.role === "assistant" && wasAutoSafetyReply(last.content);
    if (safety.level === "crisis" && !corrected) {
      const reply = crisisReply(context.partnerName);
      await ctx.runMutation(internal.coach.conversations.append, { id: args.id, userMessage: message, assistantMessage: reply });
      return { reply, crisis: true, loop: false };
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new ConvexError("The coach isn't connected yet. Add ANTHROPIC_API_KEY to the Convex environment and try again.");
    }

    const userMessages = [...context.messages.filter((m) => m.role === "user").map((m) => m.content), message];
    const loop = detectReassuranceLoop(userMessages);
    const system = buildSystemPrompt({
      displayName: context.displayName,
      partnerName: context.partnerName,
      faith: context.faith,
      mySections: context.mySections,
      partnerSections: context.partnerSections,
      taskPrompt: taskPromptFor(args.task),
      tools: coachToolList(availableTools(context.rooms)),
      paths: coachPathList(availablePaths(availableTools(context.rooms))),
      lines: context.lines,
      orchardSignals: context.orchardSignals,
      loopSuspected: loop,
      safetyConcern: safety.level !== "none" || corrected,
      safetyCorrection: corrected,
      wellPath: args.task?.startsWith("well.") ? context.wellPath : null,
      mentor: args.task?.startsWith("metamorphosis.") ? { voice: MENTOR_VOICE, sheet: context.mentorSheet, shelf: context.mentorShelf } : null,
      hearth: args.task?.startsWith("hearth.") ? { voice: hearthVoiceFor(args.task), known: context.known, style: context.hearthStyle, little: args.task === "hearth.girl" ? context.littleNotes.girl : args.task === "hearth.teen" ? context.littleNotes.teen : null } : null,
      known: args.task?.startsWith("hearth.") ? [] : context.known,
      kept: context.kept,
      noticed: context.noticed,
      evidence: context.evidence,
      felt: context.felt,
      rooted: args.task?.startsWith("rooted.") || args.task?.startsWith("orchard.") || args.task === "reCentered.circle" || args.task === "reCentered.talk" || args.task?.startsWith("hearth.") || args.task === "tend.repair" || args.task === "tend.talkItOut" ? context.rooted : null,
    });

    const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 90_000 });
    let reply: string;
    try {
      // Thinking and the visible words share max_tokens, so the cap is roomy; completeText finishes a reply that still runs out.
      const out = await completeText(client, {
        model: COACH_MODEL,
        max_tokens: COACH_MAX_TOKENS,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        system,
        messages: [...context.messages, { role: "user", content: message }],
      });
      if (out.kind === "refusal") {
        reply = "I can't go further with that one, and I don't want to leave you alone with it. If you're not safe, call or text 988. Otherwise, tell me what's underneath it and we'll take that instead.";
      } else {
        reply = out.text;
        if (!reply) reply = "I didn't manage a reply that time. Say it again, or say it a different way, and I'll try again.";
      }
      // The coach, having read the whole message, may judge the person is at risk: the tag brings up the card.
      const tagged = takeCrisisTag(reply);
      reply = tagged.reply;
      if (tagged.flagged) {
        await ctx.runMutation(internal.coach.conversations.append, { id: args.id, userMessage: message, assistantMessage: reply });
        return { reply, crisis: true, loop };
      }
    } catch (err) {
      console.error("coach.chat.send: model call failed", err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      if (err instanceof Anthropic.AuthenticationError) {
        throw new ConvexError("The coach's key isn't being accepted. Check ANTHROPIC_API_KEY in Convex.");
      }
      if (err instanceof Anthropic.RateLimitError) {
        throw new ConvexError("The coach is busy right now. Give it a minute and try again. Your message is still in the box.");
      }
      if (err instanceof Anthropic.APIConnectionTimeoutError) {
        throw new ConvexError("The coach took too long to answer. Try again, or try a shorter message. Your message is still in the box.");
      }
      if (err instanceof Anthropic.APIError) {
        throw new ConvexError(`The coach couldn't answer just now (${err.status ?? "no status"}). Try again in a moment. Your message is still in the box.`);
      }
      throw new ConvexError(`The coach hit a snag: ${err instanceof Error ? err.message : String(err)}. Your message is still in the box.`);
    }

    await ctx.runMutation(internal.coach.conversations.append, { id: args.id, userMessage: message, assistantMessage: reply });
    return { reply, crisis: false, loop };
  },
});
