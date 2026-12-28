/**
 * Finishing a reply that ran out of room.
 *
 * The model's thinking and its visible words share one output cap
 * (max_tokens). When the cap is hit, the reply stops mid-sentence and the
 * response says stop_reason "max_tokens". The caps are now generous, and
 * when one is still hit the caller asks once for the rest; these pure
 * helpers stitch the two halves and, as a last resort, trim a dangling
 * fragment back to the last whole sentence so nobody reads "and start as".
 */

/** The nudge sent after a cut-off reply, with the cut-off text as the assistant's turn. */
export const CONTINUE_NUDGE =
  "(Your last message was cut off before you finished. Repeat the last few words you wrote, then finish the thought in a sentence or two. Do not start over and do not repeat the rest of what you already said.)";

/** Characters a finished sentence can end with (including a closing quote or bracket after the stop). */
const SENTENCE_END = /[.!?…]["'”’)\]]*\s*$/;

/** True when the text ends on a sentence boundary (or a tag like [[tool:x]] on its own). */
export function endsCleanly(text: string): boolean {
  const t = text.trimEnd();
  if (!t) return true;
  return SENTENCE_END.test(t) || /\]\]$/.test(t);
}

/**
 * Cut a dangling fragment back to the last whole sentence. Keeps the text as
 * is when it already ends cleanly, and keeps it whole when there is no earlier
 * sentence end to fall back to (a fragment beats nothing).
 */
export function trimToSentence(text: string): string {
  const t = text.trimEnd();
  if (endsCleanly(t)) return t;
  let last = -1;
  const re = /[.!?…]["'”’)\]]*(?=\s)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) last = m.index + m[0].length;
  if (last <= 0) return t;
  return t.slice(0, last).trimEnd();
}

/**
 * Join a cut-off reply with its continuation. The nudge asks the model to
 * repeat its last few words, so an overlap (the longest tail of the first
 * part that the second part starts with) is dropped once; otherwise the
 * halves are joined with a single space.
 */
export function joinContinuation(partial: string, rest: string): string {
  const a = partial.trimEnd();
  const b = rest.replace(/^[\s…—–-]+/, "");
  if (!b) return a;
  if (!a) return b;
  const max = Math.min(a.length, b.length, 240);
  for (let len = max; len >= 2; len--) {
    const tail = a.slice(a.length - len);
    if (b.startsWith(tail)) {
      // Match on a word boundary only, so "as" + "asking" is not treated as an overlap.
      const before = a[a.length - len - 1];
      if (before === undefined || /\s/.test(before) || /^\W/.test(tail)) return a + b.slice(len);
    }
  }
  return `${a} ${b}`;
}
