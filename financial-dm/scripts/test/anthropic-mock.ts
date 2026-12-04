/**
 * Stand-in for the Anthropic Messages API, for the local test rig only.
 * It never calls the real service. It reads the system prompt to see which
 * tool is asking and answers with canned JSON in the shape that tool expects,
 * so the whole site can be clicked through without an API key or a bill.
 *
 *   bun run scripts/test/anthropic-mock.ts
 * then run the site with ANTHROPIC_BASE_URL=http://127.0.0.1:4456 and any ANTHROPIC_API_KEY.
 */
const PORT = Number(process.env.MOCK_PORT || 4456);

const hooks = [
  { hook: "Your first paycheck is smaller than the job ad said.", hookType: "direct_callout" },
  { hook: "$600 a week turns into $490 and nobody explains why.", hookType: "number_specific" },
  { hook: "The raise you got might not be a raise at all.", hookType: "curiosity_gap" },
];
const tail = {
  callToActions: ["Follow for tomorrow, when I break down the next line on that stub.", "Drop the money word that confuses you most in the comments.", "Send this to someone starting their first job this month."],
  captions: ["Your first pay stub, line by line.\n\nGross is what you earned. Net is what you keep. Here is where the rest went.", "Nobody explained the stub to me either.\n\nSocial Security, Medicare, federal tax: what each one is and why it is there.", "What did your first check look like?\n\nMost people remember the shock. Here is the math behind it."],
  hashtags: ["#MoneyBrokenDown", "#FirstPaycheck", "#PayStub", "#MoneyBasics", "#PersonalFinance", "#BudgetingForBeginners"],
};
const body =
  "Here is the thing nobody says out loud. The number on the job ad is gross pay, and the number in your bank account is net pay. Between the two, three things happen. Social Security takes 6.2 percent. Medicare takes 1.45 percent. Then federal income tax takes a slice that depends on the form you filled out on your first day, the W4. On a 600 dollar week, that is roughly 100 dollars gone before you see a cent. None of that is a mistake and none of it is personal. It is the same math for everyone. The move this week is simple. Pull up one pay stub and read every line once. If your refund is always huge, that W4 is set too high and your paycheck is paying the government early. Change it with HR and the money comes back to you every single week instead of once a year.";
const lines = [
  { say: "The number on the job ad is not the number that lands in your account.", onScreen: "Gross pay vs net pay", broll: "John to camera" },
  { say: "Three things come out first. Social Security takes 6.2 percent.", onScreen: "Social Security: 6.2%", broll: "hand holding a pay stub at a kitchen table" },
  { say: "Medicare takes 1.45 percent, and both of those fund programs you will use later.", onScreen: "Medicare: 1.45%", broll: "close up of a pay stub deductions column" },
  { say: "Then federal income tax takes a slice set by the W4 you signed on day one.", onScreen: "Your W4 sets the tax slice", broll: "person filling out a form at a desk" },
  { say: "On a 600 dollar week that is about 100 dollars gone before you see a cent.", onScreen: "$600 becomes about $490", broll: "calculator and coffee on a desk" },
  { say: "This week, read one stub line by line. Ten minutes and the mystery is gone.", onScreen: "Read one pay stub this week", broll: "John to camera" },
];
const points = [
  "Gross is what you earned, net is what you keep. Say the two numbers from a real first paycheck, about 600 and about 490.",
  "Name the three lines in between: Social Security at 6.2 percent, Medicare at 1.45 percent, federal income tax set by the W4.",
  "A big refund means the W4 is set too high. Tell the story of someone who fixed it and saw every check go up.",
  "The move: read one stub line by line this week and keep it in a folder.",
];
const slides = [
  { heading: "Your first pay stub, explained", body: "Gross is what you earned. Net is what you keep. The lines between them are not a mistake." },
  { heading: "Social Security: 6.2%", body: "Comes out of every check. Funds the program you will draw from later." },
  { heading: "Medicare: 1.45%", body: "Same deal: a small slice now, health coverage after 65." },
  { heading: "Federal income tax", body: "The slice is set by the W4 you signed on day one. You can change it any time." },
  { heading: "One move this week", body: "Read one pay stub line by line. Ten minutes, and the mystery is gone for good." },
];

function answer(system: string, user: string): unknown {
  const sys = system.toLowerCase();
  if (sys.includes("prompter beats")) {
    const text = user;
    const words = text.split(/\s+/).filter(Boolean);
    const beats = [];
    for (let i = 0; i < words.length; i += 6) beats.push({ section: i === 0 ? "hook" : i + 6 >= words.length ? "cta" : "body", text: words.slice(i, i + 6).join(" "), emphasis: [], cue: null });
    return { beats };
  }
  if (sys.includes('"shots"')) return { shots: [{ beat: user.split("\n").find((l) => l.trim().length > 20) ?? "hook", shot: "John at a kitchen table reading a pay stub", source: "film", clipId: null, onScreenText: "Gross pay vs net pay", notes: "eye level, one take" }, { beat: "Social Security takes 6.2 percent.", shot: "close up of a pay stub deductions column", source: "stock", clipId: null, onScreenText: "Social Security: 6.2%", notes: "" }] };
  if (sys.includes('"ideas"')) return { ideas: [{ beat: "Your first paycheck", query: "person reading pay stub kitchen", why: "The hook: the moment the number is smaller than expected" }, { beat: "Social Security takes 6.2 percent", query: "pay stub close up deductions", why: "Show the line he is talking about" }] };
  if (sys.includes('"slides"')) return { title: "Your First Pay Stub", captions: tail.captions, ctaSlides: tail.callToActions.map((c) => ({ heading: "One more thing", body: c })), hashtags: tail.hashtags, slides };
  if (sys.includes('"cards"')) return { cards: [{ headline: "Myth: your paycheck is what the job ad said", body: "Math: Social Security (6.2%), Medicare (1.45%) and income tax come out first. A $600 week lands around $490.", punchline: "Gross earns. Net keeps." }, { headline: "1 in 5 credit reports has an error", body: "An FTC study found about 1 in 5 people had a mistake on at least one report. Pull yours free every week.", punchline: "Look. It is free." }], callToActions: tail.callToActions, ctaCards: tail.callToActions.map((c) => ({ headline: "Want tomorrow's one?", body: c, punchline: "Money, broken down." })), captions: tail.captions, hashtags: tail.hashtags };
  if (sys.includes("section: title")) return { title: "Where Your First Paycheck Went" };
  if (sys.includes("section: callToAction")) return { callToActions: tail.callToActions.slice().reverse() };
  if (sys.includes("section: captions")) return { captions: tail.captions.slice().reverse() };
  if (sys.includes("section: hashtags")) return { hashtags: ["#MoneyBrokenDown", "#Paycheck", "#Taxes", "#MoneyTips", "#FinanceBasics", "#AdultingMoney"] };
  if (sys.includes("replacement hooks")) return { hooks: hooks.slice().reverse() };
  if (sys.includes("free flowing")) return { title: "Your First Pay Stub", hooks, points, ...tail };
  if (sys.includes("voiceover and on screen text")) return { title: "Your First Pay Stub", hooks, lines, ...tail };
  return { title: "Your First Pay Stub", hooks, body, ...tail };
}

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    if (req.method !== "POST") return new Response("anthropic mock", { status: 200 });
    const payload = (await req.json()) as { system?: string; messages?: Array<{ role: string; content: unknown }> };
    const system = String(payload.system ?? "");
    const last = payload.messages?.[payload.messages.length - 1];
    const user = typeof last?.content === "string" ? last.content : JSON.stringify(last?.content ?? "");
    const out = answer(system, user);
    return Response.json({ id: "msg_mock", type: "message", role: "assistant", model: "mock", content: [{ type: "text", text: JSON.stringify(out) }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
  },
});
console.log(`anthropic mock on http://127.0.0.1:${PORT}`);
