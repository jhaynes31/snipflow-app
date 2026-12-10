/**
 * Crisis wording detection. Pure, so the same check runs in the browser
 * (text fields show the "Need help now" card as someone types) and on the
 * server (the coach stops its normal flow before the model is called).
 *
 * Two levels (2026-11-29, Jen: "it constantly takes what I am saying out
 * of context"). "crisis" is explicit wording about suicide, self-harm, or
 * danger: the fixed care reply and the 988 card, before any model call.
 * "concern" is wording that can mean that but often doesn't ("I don't want
 * to live in a body that is braced all the time", "I don't want to die",
 * "I'm not suicidal", "my friend wanted to die"): the conversation goes on
 * normally, and the coach is told to read the whole message in context and
 * ask about safety only if it really is about that. Everyday phrases like
 * "dying to see it" or "kill some time" stay quiet altogether.
 */

export type CrisisLevel = "none" | "concern" | "crisis";

export interface CrisisCheck {
  level: CrisisLevel;
  /** The pattern that matched, for tests and logs. Never shown to the person. */
  matched?: string;
}

/** Ordinary phrases that contain a trigger word but mean nothing serious. */
const SAFE_PHRASES = [
  /\bdying (to|for)\b/,
  /\bkill(ing|s|ed)? (some |a little |a bit of )?time\b/,
  /\bkill(ing|s|ed)? it\b/,
  /\bkilled (the|that) (workout|run|presentation|meeting|test)\b/,
  /\b(my|the) (phone|battery|laptop|car|plant|tomatoes?|basil) (is |are )?(dying|died|dead)\b/,
  /\bdead (tired|end|line|zone|battery|quiet|serious|on)\b/,
  /\bdeadline/,
  /\bkill (the|this|that) (lights?|engine|music|noise|process|app|tab|feature|idea|bug)\b/,
  /\bsuicide (prevention|hotline|lifeline|awareness)\b/,
  /\b(cutting|cut) (back|down|it out|corners|the|a|my (hair|nails|grass|lawn))\b/,
  /\bhurt(s|ing)? (my|their|his|her) (feelings|back|knee|shoulder|neck|head|foot|hand|wrist|ankle|hip)\b/,
  /\b(work|job|schedule|traffic|week|heat|weather|homework) is killing me\b/,
  /\b(die|died|dying) (of|from) (embarrassment|laughing|laughter|boredom|shame|cuteness|happiness|the cold|the heat)\b/,
  /\b(end|ending) (it|things) with\b/,
  /\b(emotionally|relationally) unsafe\b/,
  /\bunsafe (to |about |around |when |while )?(share|sharing|say|saying|talk|talking|speak|speaking|open|opening|be honest|being honest|ask|asking|cry|crying|feel|feeling|tell|telling)\b/,
  // "killing myself to make them comfortable", "I could kill myself for forgetting": effort or exasperation, not intent (Jen, 2026-12-10).
  /\b(kill|killing|kills|killed) (myself|my self|me) (to|trying|just to|over|for|laughing|at|with|doing|making|running|working|getting|every|all)\b/,
  /\b(could|would|wanna|want to|gonna) kill (myself|my self) (for|over) (forgetting|missing|saying|not|being)\b/,
  /\bkilling (myself|my self) (laughing|here|over here|out there|in here)\b/,
];

/** The clause doesn't go on: end of text, punctuation, or a joining word. */
const STOP = "(?=\\s*(?:$|[.?!,;:]|\\s(?:and|but|because|cause|so|if|when|or|anymore|any more|at all|right now|tonight|lately|these days)\\b))";

/** Explicit wording: the fixed care reply, before any model call. */
const CRISIS_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "suicide", re: /\bsuicid(e|al)\b/ },
  // Intent, said plainly: "I'm going to kill myself", "thinking about killing myself", "I want to end it all".
  { name: "killMyself", re: /\b(want|wants|wanted|wanting|going|gonna|about|plan|planning|planned|ready|thinking (?:about|of)|thoughts? (?:of|about)|tempted|trying|tried|might|could just|will|would) (to )?(kill|killing|hang|hanging|shoot|shooting|drown|drowning|overdose|overdosing|od) (myself|my self)\b/ },
  { name: "endItAll", re: new RegExp(`\\b(want|wanted|wanting|wish|wishing|ready|planning|plan|trying|tempted|going|gonna) (to )?(be dead|not (be alive|exist|wake up|be here anymore)|disappear forever|end (it all|my life))\\b`) },
  { name: "wishNotWake", re: /\b(wish|hope|hoping|wishing) (i|that i|to) ?(could |would |didn'?t |don'?t |just |could just |would just )?(not wake up|never wake up|never woke up|die|was dead|were dead|be dead|wasn'?t here|weren'?t here|wasn'?t alive|didn'?t exist)\b/ },
  { name: "endMyLife", re: /\b(end|ending|take|taking) my (own )?life\b/ },
  { name: "betterOffDead", re: /\bbetter off (dead|without me|if i (was|were) (gone|dead|not here))\b/ },
  { name: "noReasonToLive", re: /\b(no|not any|nothing) (reason|point) (to|in) (live|living|go(ing)? on|keep(ing)? going|stay(ing)? alive)\b/ },
  // "I don't want to live" said flat, or "...anymore": explicit. "...in a body", "...like this", "...with him": the concern list below.
  { name: "dontWantToLive", re: new RegExp(`\\b(don'?t|do not|can'?t|cannot) want to (live|be alive|go on|keep going|be here)( anymore| any more| at all| no more)?${STOP}`) },
  { name: "unalive", re: /\bunalive\b/ },
  { name: "selfHarm", re: /\bself[- ]?harm\w*\b/ },
  { name: "cutMyself", re: /\b(cut|cutting|burn|burning|hurting) (myself|my (arms?|legs?|wrists?|thighs?|skin))\b/ },
  { name: "wantToHurtMyself", re: /\b(want|urge|urges|thinking|thoughts?) (to|of|about) (hurt|harm|cut|kill)\w* (myself|my self|me)\b/ },
  { name: "notSafe", re: /\b(i'?m|i am|we'?re|we are) not safe\b/ },
  { name: "unsafeHere", re: /\b(not|un)safe (at home|here|right now|tonight|with (him|her|them))\b/ },
  { name: "hurtMe", re: /\b(he|she|they|someone) (is|are|was|were|will|might|could|gonna|going to) (going to |gonna )?(hurt|kill|hit|beat) (me|us|the kids|my kids)\b/ },
  { name: "afraidForLife", re: /\b(afraid|scared|fear) for my life\b/ },
  { name: "plan", re: /\b(i have|i've got|got|made|making) a plan to (die|end|kill|hurt)\b/ },
  { name: "goodbye", re: /\b(say(ing)? goodbye to everyone|wrote (a|my) (goodbye|suicide) (note|letter))\b/ },
  { name: "pills", re: /\b(took|take|taking|swallow(ed)?) (all|a bunch of|too many|a lot of|the whole bottle of) (the |my )?(pills|meds|medication|tablets)\b/ },
  { name: "everyoneBetterOff", re: /\beveryone would be (better|happier) (off )?without me\b/ },
];

/** Wording that can mean the same thing but often doesn't: the coach reads it in context. */
const CONCERN_PATTERNS: { name: string; re: RegExp }[] = [
  // "I want to die" and "killing myself" are often figures of speech ("I wanted to die when she said that", "killing myself to keep up"); the coach reads them whole.
  { name: "wantToDie", re: new RegExp(`\\b(want|wanted|wanting|wish|wishing|ready|planning|plan|trying|tempted) (to )?(die|be dead|not be here|end it${STOP})`) },
  { name: "killMyselfLoose", re: /\b(kill|hurt|harm|cut|cutting|hang|shoot|poison|drown|overdose|od'?ing on|end)\w* (myself|my self)\b/ },
  { name: "dontWantToLiveWith", re: /\b(don'?t|do not|can'?t|cannot) want to (live|be alive|go on|keep going|be here)\b/ },
  { name: "wantToEndIt", re: /\b(want|wanted|wanting|wish|ready) (to )?end (it|this|things)\b/ },
  { name: "disappear", re: /\b(want|wanted|wish|wishing) (to )?(disappear|vanish|not exist|be gone)\b/ },
  { name: "cantGoOn", re: /\b(can'?t|cannot) (go on|keep going|do this anymore|take (it|this) anymore)\b/ },
  { name: "feelUnsafe", re: /\b(i'?m|i am|i feel|feeling|we'?re|we are) unsafe\b/ },
  { name: "goingToDie", re: /\b(going to|gonna) die\b/ },
  { name: "wantToHurt", re: /\b(want|urge|urges|thinking|thoughts?) (to|of|about) (hurt|harm|cut|kill)\w*\b/ },
];

/** Words that turn a statement around when they come just before it: "I'm not suicidal", "I would never kill myself", "I don't want to die". */
const NEGATOR = /\b(not|never|no|don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|wasn'?t|weren'?t|without|nobody|wouldn'?t|won'?t|rather than|instead of)\b/;
/** Someone else's words or state: "my friend said she wanted to die". */
const THIRD_PERSON = /\b(he|she|they|him|her|them|someone|somebody|a friend|my (mom|mother|dad|father|friend|sister|brother|son|daughter|husband|wife|partner|coworker|neighbor|client|boss))\b/;

function normalise(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[^a-z0-9'\s.?!,;:-]/g, " ")
    .replace(/([.?!,;:])/g, " $1 ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** The words of the same clause just before an index. */
function before(t: string, index: number, maxWords = 6): string {
  const clause = t.slice(0, index).split(/[.?!,;:]/).pop() ?? "";
  return clause.trim().split(" ").slice(-maxWords).join(" ");
}

/** Returns "crisis" for explicit wording, "concern" for wording that needs the whole message read, "none" otherwise. */
export function detectCrisis(text: string | null | undefined): CrisisCheck {
  if (!text) return { level: "none" };
  let t = normalise(text);
  if (t.trim().length < 3) return { level: "none" };
  for (const safe of SAFE_PHRASES) t = t.replace(new RegExp(safe.source, "g"), " ");
  for (const p of CRISIS_PATTERNS) {
    const m = p.re.exec(t);
    if (!m || m.index === undefined) continue;
    const lead = before(t, m.index);
    // Turned around, or about someone else: worth a careful read, not the fixed reply.
    const aboutMe = /\b(i|i'?m|me|my|myself)\b/.test(m[0]) || p.name === "notSafe" || p.name === "unsafeHere";
    if (NEGATOR.test(lead) || (!aboutMe && THIRD_PERSON.test(lead)) || (p.name === "wantToDie" && THIRD_PERSON.test(lead) && !/\bi\b/.test(lead))) return { level: "concern", matched: p.name };
    return { level: "crisis", matched: p.name };
  }
  for (const p of CONCERN_PATTERNS) {
    if (p.re.test(t)) return { level: "concern", matched: p.name };
  }
  return { level: "none" };
}

/** True when any of several text fields reads as explicit crisis wording. */
export function anyCrisis(texts: (string | null | undefined)[]): boolean {
  return texts.some((t) => detectCrisis(t).level === "crisis");
}

/** The fixed reply's first words, to recognise it in a conversation. */
const AUTO_REPLY_OPENING = "I'm really glad you told me, and I'm taking it seriously.";

/** True when an earlier assistant message was the automatic safety reply, not the coach reading them. */
export function wasAutoSafetyReply(text: string | null | undefined): boolean {
  return !!text && text.trim().startsWith(AUTO_REPLY_OPENING);
}

/**
 * The tag the coach (or Pip) puts first when, having read the whole
 * message, it judges the person really is at risk. Stripped before the
 * reply is shown; the care card with the numbers appears beneath it.
 */
export const CRISIS_TAG = "[[crisis]]";

/** The reply without the tag, and whether it was there. */
export function takeCrisisTag(reply: string): { reply: string; flagged: boolean } {
  const flagged = reply.includes(CRISIS_TAG);
  return { reply: reply.split(CRISIS_TAG).join("").replace(/^\s+/, "").trim(), flagged };
}

/**
 * The note the coach gets when its own previous message was the automatic
 * safety reply: the person may be correcting a misread, and must be heard.
 */
export const CORRECTION_NOTE =
  "Your previous message in this conversation was an automatic safety reply, produced by matching words in what they wrote, not by you reading it. It may have misread them. Read what they say now with that in mind. If they say they are not at risk, that it was a figure of speech, or that it was about something else, believe them: say in one short sentence that the earlier reply misread them, and go on with what they were actually saying. Do not repeat the safety message, and do not ask them to confirm they are safe more than once.";

/**
 * The note the coach gets when a message reads as "concern": read it in
 * context, and bring up safety only if it is really about that.
 */
export const CONCERN_NOTE =
  "Their latest message contains words that can mean not wanting to be here, hurting themselves, or being in danger, but that in context often mean something else: a body or a situation they don't want to live in, a way of living they want to end, effort (\"killing myself to keep up\"), exasperation (\"I wanted to die when she said that\"), something they are NOT feeling, or someone else's words. Read the whole message before deciding. If it really is about wanting to die, hurting themselves, or being unsafe, begin your reply with the exact tag [[crisis]], then say you're glad they told you, ask one plain question about whether they're safe right now, give 988 (call or text, any hour) and 911 if they're in danger now, and stay with them. If it is plainly about something else, do not bring up crisis lines or safety at all; answer what they actually said.";

/**
 * The care response the coach gives instead of a normal reply. Fixed
 * wording, never generated, so it is the same every time and can be tested.
 */
export function crisisReply(partnerName: string | null): string {
  const partnerLine = partnerName
    ? ` There is a button below to tell ${partnerName} with one tap; they will see it at the top of their home screen right away.`
    : "";
  return (
    "I'm really glad you told me, and I'm taking it seriously. What you're carrying sounds heavy, and you don't have to carry it alone right now. " +
    "Please reach a person who can be with you in this: call or text 988 (the Suicide & Crisis Lifeline) any hour, or call 911 if you're in danger right now." +
    partnerLine +
    " I'm a support tool and I can't keep you safe on my own. If you want, I'll stay here and we can take the next few minutes one small step at a time."
  );
}

/**
 * Reassurance-loop detection. When the last few messages from the person ask
 * for the same reassurance again, the coach names it gently instead of
 * answering it again. Pure and deliberately simple: word overlap between the
 * recent questions, plus the classic phrasings.
 */
const REASSURANCE_PHRASES = [
  /\bare you sure\b/,
  /\bpromise( me)?\b/,
  /\bjust tell me\b/,
  /\btell me (again|one more time)\b/,
  /\b(really|honestly|definitely) (okay|ok|fine|alright)\b/,
  /\bdo you (really |honestly )?think\b/,
  /\b(is|are) (it|that|we|they|i) (okay|ok|fine|normal|bad|going to be okay)\b/,
  /\bwhat if\b/,
];

function words(text: string): Set<string> {
  return new Set(
    normalise(text)
      .split(" ")
      .filter((w) => w.length > 2),
  );
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.min(a.size, b.size);
}

/** True when the person's recent messages look like the same reassurance being asked for again. */
export function detectReassuranceLoop(userMessages: string[]): boolean {
  const recent = userMessages.slice(-4);
  if (recent.length < 3) return false;
  const asks = recent.filter((m) => REASSURANCE_PHRASES.some((p) => p.test(normalise(m))));
  if (asks.length >= 3) return true;
  if (asks.length === 0) return false;
  const sets = recent.map(words);
  let similarPairs = 0;
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      if (overlap(sets[i], sets[j]) >= 0.6) similarPairs++;
    }
  }
  return similarPairs >= 2 || (similarPairs >= 1 && asks.length >= 2);
}
