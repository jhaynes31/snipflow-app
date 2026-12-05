import { BRAND_NAME, BRAND_TAGLINE, SOCIAL_LINKS } from "./brand";
import type { AreaKey } from "./moneyProfile";
import type { LifeGuideId } from "./coverageEngine";

/**
 * The free guides. Each one is content rendered by a single template
 * (components/guides/GuidePage.tsx) as a web page at /guides/<id> and
 * printed to a matching PDF at /guides/<id>.pdf by scripts/guide-pdf.ts.
 *
 * Rules: nothing a reader types is ever collected; no sensitive fields;
 * warm and practical; John is named as the brand file names him; every
 * guide ends with the education disclaimer. All copy is a DRAFT for John's
 * review.
 */

export type GuideBlock =
  | { type: "paragraph"; text: string }
  | { type: "note"; text: string; tone?: "safety" | "info" }
  | { type: "checklist"; heading?: string; items: string[] }
  | { type: "questions"; heading?: string; items: string[]; lines?: number }
  | { type: "table"; heading?: string; columns: string[]; rows: number }
  | { type: "filled"; heading?: string; columns: string[]; rows: string[][] }
  | { type: "fields"; heading: string; items: string[] }
  | { type: "facts"; heading?: string; items: string[] }
  | { type: "steps"; heading?: string; items: string[] }
  | { type: "pagebreak" };

export interface GuidePage {
  id: string;
  /** "money" guides come from the Money Check-Up; "life" guides from the Life Insurance Check. */
  quiz: "money" | "life";
  icon: string;
  title: string;
  subtitle: string;
  /** One line shown on the quiz's result screen. */
  blurb: string;
  /** John's intro, in his voice. */
  intro: string;
  body: GuideBlock[];
  pageLimit: 1 | 2;
}

export const GUIDE_CTA = { text: "Want more of this? John breaks one money idea down every day.", url: SOCIAL_LINKS.tiktok.url };

export const GUIDE_FOOTER = {
  brand: BRAND_NAME,
  agent: "John",
  agentTitle: BRAND_TAGLINE,
  disclaimer: "Education, not personal financial, tax, or legal advice. Your situation is your own; a licensed professional can look at the details. Coverage details vary by policy and employer.",
};

export const GUIDE_PAGES: GuidePage[] = [
  // ── Money Check-Up guides, one per area ──────────────────────────
  {
    id: "emergency-fund-starter",
    quiz: "money",
    icon: "🛡️",
    title: "Emergency Fund Starter Guide",
    subtitle: "How much to keep, where to keep it, and how to start with what you have",
    blurb: "How much to keep, where to keep it, and how to start this month.",
    intro: "An emergency fund isn't about getting rich. It's about the day the transmission dies not turning into a credit card story you tell for three years.",
    body: [
      { type: "steps", heading: "How much, in three stages", items: ["Stage one: $1,000. Enough to cover most surprise bills without a card. Get here first, even if it takes a few months.", "Stage two: one month of must-pay bills. Rent or mortgage, food, utilities, insurance, minimum payments. Add them up; that number is your target.", "Stage three: three to six months. Three if two incomes come into your home, closer to six if one income carries everything or your work is seasonal."] },
      { type: "checklist", heading: "Where to keep it", items: ["A savings account at a different bank than your checking. Out of sight is harder to raid.", "A high-yield savings account pays you to wait. Look for no monthly fee and no minimum balance.", "Make sure the account is insured (FDIC for banks, NCUA for credit unions). Never the stock market: this money has to be there on a bad day."] },
      { type: "checklist", heading: "How to fill it without feeling it", items: ["Set an automatic transfer for the day after payday. Start with any amount, even $25.", "Send half of every windfall (tax refund, bonus, birthday cash) straight to the fund.", "When a debt gets paid off, redirect that payment to the fund for three months.", "Write the target number somewhere you'll see it. Cross off milestones."] },
      { type: "facts", heading: "The two house rules", items: ["What counts: job loss, medical bills, car and home repairs you can't drive or live without. What doesn't: sales, trips, gifts, \"I deserve it.\"", "Refill first. If you use it, the next paycheck goes back to refilling before anything optional."] },
    ],
    pageLimit: 1,
  },
  {
    id: "paycheck-split-plan",
    quiz: "money",
    icon: "✂️",
    title: "Paycheck Split Plan",
    subtitle: "You can't spend what never hits checking",
    blurb: "How to route part of every paycheck to savings before it lands in checking.",
    intro: "The oldest trick there is: pay yourself before the bills get a look. Set it up once and it works while you sleep.",
    body: [
      { type: "paragraph", text: "Willpower runs out. Automation doesn't. When part of your paycheck lands in savings before you ever see it, saving stops being a decision you have to win every month." },
      { type: "steps", heading: "Step by step", items: ["Open a separate savings account, ideally at a different bank from your checking. Have the routing and account numbers handy.", "Ask HR or payroll for the direct deposit form, or find it in your payroll app. Most let you add a second account.", "Choose a fixed dollar amount or a percentage. Start at 5% if you're unsure; you can raise it later.", "Set the savings account as the smaller deposit and checking as \"remainder,\" so nothing bounces.", "Check the first paycheck after the change to confirm both deposits landed."] },
      { type: "filled", heading: "How much? Pick a level", columns: ["Level", "Of each paycheck", "On $2,000 take-home"], rows: [["Starter", "3%", "$60"], ["Steady", "5%", "$100"], ["Serious", "10%", "$200"], ["All in", "15%", "$300"]] },
      { type: "checklist", heading: "Raise it without feeling it", items: ["Every raise: move half of the increase into the split.", "Every January: add one percentage point.", "Paid off a debt? Add that payment to the split for three months before you decide what else to do with it."] },
      { type: "table", heading: "My plan", columns: ["Account", "Amount or %", "Set up on", "Next raise: new amount"], rows: 3 },
    ],
    pageLimit: 1,
  },
  {
    id: "debt-payoff-plan",
    quiz: "money",
    icon: "⚖️",
    title: "Debt Payoff Plan",
    subtitle: "Pick your order, smallest balance or highest rate, and stick to it",
    blurb: "Pick an order of attack and a monthly number, then watch one balance at a time hit zero.",
    intro: "Debt isn't a character flaw. It's a list, and lists get shorter when you hit the same line over and over.",
    body: [
      { type: "table", heading: "1. List every debt", columns: ["Debt", "Balance", "Interest rate", "Minimum payment"], rows: 6 },
      { type: "facts", heading: "2. Choose your order", items: ["Snowball: smallest balance first. Quick wins keep you going. Best if motivation is the hard part.", "Avalanche: highest interest rate first. Saves the most money over time. Best if you'll stick with it either way.", "Either one works. The only wrong choice is switching every month."] },
      { type: "checklist", heading: "3. Find the extra", items: ["Pay the minimum on everything, then send every extra dollar to the debt at the top of your list.", "Tax refund, bonus, side gig money: the top debt takes the hit.", "One no-spend weekend a month; whatever you didn't spend goes to the top debt.", "When the top debt hits zero, its whole payment rolls onto the next one. That's the snowball."] },
      { type: "fields", heading: "My first target", items: ["Debt:", "Balance:", "Extra payment per month:", "Gone by (estimate):"] },
      { type: "note", tone: "info", text: "A card at 24% interest costs about $2 a month for every $100 you carry. Paying only the minimum on $5,000 can take more than 15 years." },
    ],
    pageLimit: 1,
  },
  {
    id: "lower-your-rate-call",
    quiz: "money",
    icon: "📞",
    title: "Lower Your Rate Call Script",
    subtitle: "Ten minutes on the phone can cut the interest you pay",
    blurb: "What to say when you call your card company to ask for a lower rate.",
    intro: "Card companies say no to people who don't ask and, surprisingly often, yes to people who do. Here's exactly what to say.",
    body: [
      { type: "checklist", heading: "Before you call", items: ["Know your current rate (it's on your statement as APR).", "Know how long you've had the card and whether you've paid on time.", "Have one competing offer in mind: a mailer, an email, or a card advertised at a lower rate.", "Call the number on the back of the card and ask for a \"rate review\" or \"retention.\""] },
      { type: "steps", heading: "The script", items: ["You: \"Hi, I've been a customer since ______ and I've always paid on time. My rate is ___%, and I'm seeing offers around ___%. I'd like to stay with you. Can you lower my rate?\"", "If they say no: \"I understand. Is there a promotional rate, a hardship program, or anyone in retention who can review my account?\"", "If they offer something small: \"Thank you. Is that the best you can do today? I'm comparing this with a balance transfer offer.\"", "Either way, finish with: \"Can you note the account that I asked, and when would be a good time to check again?\""] },
      { type: "checklist", heading: "After the call", items: ["Write down the date, who you spoke to, and the answer.", "If it's a no, call again in three to six months. Rates change, and so do the people answering.", "Any money saved from a lower rate goes to extra payments, not to a bigger balance."] },
      { type: "table", heading: "Call log", columns: ["Date", "Card", "Old rate", "New rate", "Check again on"], rows: 4 },
    ],
    pageLimit: 1,
  },
  {
    id: "retirement-basics",
    quiz: "money",
    icon: "🌱",
    title: "Retirement Saving Basics",
    subtitle: "The first three decisions that matter, in plain language",
    blurb: "The three decisions that matter, and the two mistakes that cost the most.",
    intro: "Retirement sounds like a huge problem, but it comes down to three decisions. Make them once, then let time do the work.",
    body: [
      { type: "paragraph", text: "Decision 1: Start. The best day to start was years ago. The second best is this paycheck. Even 1% of your pay counts, because the habit and the years matter more than the first amount." },
      { type: "checklist", heading: "Decision 2: Where", items: ["Workplace plan first (401(k), 403(b), TSP). If your employer matches contributions, contribute at least enough to get the full match. A match is part of your pay that you only get by saving.", "An IRA next. Anyone with earned income can open one at a bank or brokerage. Traditional gives you a tax break now; Roth gives you tax-free withdrawals later. Younger and lower-earning savers often lean Roth.", "Keep it simple inside the account. A target-date fund or a broad low-cost index fund is a common starting point. This is education, not a recommendation."] },
      { type: "checklist", heading: "Decision 3: How much, and how to grow it", items: ["A common long-term target is 10% to 15% of pay, including any employer match. Don't panic if you're not there; climb toward it.", "Turn on auto-increase if your plan has it: your contribution rises 1% a year on its own.", "Every raise, move half of the increase to retirement before it reaches checking."] },
      { type: "facts", heading: "Two mistakes to avoid", items: ["Cashing out an old 401(k) when you change jobs. Move it into your new plan or an IRA instead (ask for a direct transfer); cashing out means taxes, penalties, and lost growth.", "Stopping contributions when the market drops. That's when each dollar buys more."] },
      { type: "fields", heading: "My three decisions", items: ["I'll start with (% of pay):", "In (which account):", "Auto-increase turned on (yes / no):"] },
    ],
    pageLimit: 1,
  },
  {
    id: "free-credit-report",
    quiz: "money",
    icon: "📋",
    title: "Free Credit Report Guide",
    subtitle: "Know your number before the bank does",
    blurb: "Pull your reports from all three bureaus for free and read them like a pro.",
    intro: "Your credit report is the file lenders read about you. You're allowed to read it too, for free, and most people never do.",
    body: [
      { type: "paragraph", text: "The one official site is AnnualCreditReport.com. It gives you reports from all three bureaus (Equifax, Experian, TransUnion) at no charge, as often as weekly. You'll answer a few identity questions. Anything that asks for a card number to \"unlock\" your report is not the free site." },
      { type: "checklist", heading: "What to check, top to bottom", items: ["Personal info: name, addresses, employers. Wrong entries can mean mixed-up files.", "Accounts: every card and loan listed is really yours, with the right balance and status.", "Payment history: no late payments you know you made on time.", "Inquiries: only companies you applied with. Strangers here can mean fraud.", "Collections and public records: nothing that isn't yours or is too old to still show."] },
      { type: "note", tone: "info", text: "Found a mistake? Dispute it online with the bureau that shows it. Say what's wrong and attach proof if you have it. They have about 30 days to investigate. Keep copies of everything." },
      { type: "filled", heading: "What actually moves your score", columns: ["Factor", "About", "What to do"], rows: [["Payment history", "35%", "Pay on time, every time. Autopay at least the minimum."], ["How much you owe", "30%", "Keep card balances under 30% of the limit; under 10% is better."], ["Length of history", "15%", "Keep old cards open, even if you rarely use them."], ["Mix of credit", "10%", "Don't chase this; it takes care of itself."], ["New credit", "10%", "Apply only when you need to."]] },
      { type: "facts", items: ["Scores run from 300 to 850. Many lenders treat 670 and up as good, 740 and up as very good."] },
    ],
    pageLimit: 1,
  },
  // ── Life Insurance Check guides ──────────────────────────────────
  {
    id: "beneficiary-check",
    quiz: "life",
    icon: "📜",
    title: "The Beneficiary Check",
    subtitle: "Is your coverage going where you think?",
    blurb: "A checklist for reviewing your beneficiaries, and why the designation usually overrides a will.",
    intro: "The name on that form decides where your coverage goes. Make sure it's the right one.",
    body: [
      { type: "checklist", heading: "The checklist", items: ["List a primary and a backup (contingent) beneficiary.", "Use full names.", "Make sure percentages add up to 100%.", "Don't leave it blank.", "Check retirement accounts too, since they use beneficiary designations as well.", "Review after a marriage, divorce, birth or adoption, or the death of a beneficiary."] },
      { type: "table", heading: "Your tracker", columns: ["Policy or account", "Primary", "Contingent", "Last checked"], rows: 6 },
      { type: "note", tone: "info", text: "Thinking of naming your kids? Talk with an estate attorney first about the best way to set that up for minors." },
      { type: "facts", heading: "Good to know", items: ["A beneficiary designation usually overrides a will.", "If no beneficiary is named, or none is living, the money may go to your estate and through probate.", "Minors generally can't receive the money directly; a trust or custodian can be set up for them."] },
    ],
    pageLimit: 1,
  },
  {
    id: "work-coverage-questions",
    quiz: "life",
    icon: "🧾",
    title: "Seven Questions for HR",
    subtitle: "What to ask about the life insurance you have through work",
    blurb: "What to ask HR about your work coverage: how much it is, whether you can keep it, and what happens when you leave.",
    intro: "Work coverage is a real help, right up until you change jobs. Here's how to find out exactly what yours does.",
    body: [
      { type: "paragraph", text: "Bring this to HR, or open your benefits portal, and write down what you find. Ten minutes, and you'll know what your work coverage does and doesn't do." },
      { type: "questions", heading: "Seven questions for HR", items: ["How much life insurance do I have through work (a flat amount or a multiple of salary)?", "Can I buy more? Does that require health questions?", "Who's listed as my beneficiary?", "What happens to my coverage if I leave, get laid off, or retire?", "Can I keep it or convert it? What's the deadline, and what would it cost?", "Does my coverage change as I get older?", "Is there coverage for my spouse or kids through the plan?"] },
      { type: "facts", heading: "Good to know", items: ["Work life insurance often ends, or has to be converted, when you leave a job.", "Some plans let you keep or convert coverage, often within a limited time window.", "Under IRS rules, the cost of employer-paid group term life coverage above $50,000 generally counts as taxable income to the employee."] },
    ],
    pageLimit: 1,
  },
  {
    id: "if-something-happens",
    quiz: "life",
    icon: "🗺️",
    title: "The If Something Happens Organizer",
    subtitle: "Where everything is, for the people who would need to know",
    blurb: "An \"if something happens to me\" organizer: where policies, accounts, and key documents live.",
    intro: "If something happens to you, the people you love shouldn't have to go hunting. Draw them a map.",
    body: [
      { type: "note", tone: "safety", text: "Write where things are, not account numbers or passwords. Keep this somewhere safe and tell someone you trust where it is." },
      { type: "fields", heading: "Who to call first", items: ["First call (name and number):", "Second call (name and number):", "Third call (name and number):"] },
      { type: "fields", heading: "Life insurance", items: ["Company:", "Agent (name and number):", "Where the policy is kept:"] },
      { type: "fields", heading: "Work benefits", items: ["Employer:", "HR contact (name and number):"] },
      { type: "table", heading: "Bank and retirement accounts", columns: ["Institution", "Type (checking, savings, 401(k), IRA...)", "Where statements are kept"], rows: 4 },
      { type: "fields", heading: "Home and vehicles", items: ["Where the deed is kept:", "Mortgage lender:", "Vehicles, and where the titles are kept:"] },
      { type: "pagebreak" },
      { type: "fields", heading: "Will and estate documents", items: ["Where they are:", "Attorney (name and number):"] },
      { type: "table", heading: "Bills on autopay", columns: ["Bill", "Paid from (account name, not the number)", "About when each month"], rows: 6 },
      { type: "fields", heading: "Digital life", items: ["Where the instructions for your password manager are kept:", "Who knows where to find them:"] },
      { type: "fields", heading: "Pets", items: ["Who will care for them:", "Vet (name and number):"] },
      { type: "fields", heading: "This organizer", items: ["Date last updated:", "Where the original is kept:"] },
    ],
    pageLimit: 2,
  },
];

/** Which money guide each weakest area earns. One each, chosen by the answers, never by chance. */
export const MONEY_GUIDE_FOR_AREA: Record<AreaKey, string> = {
  cushion: "emergency-fund-starter",
  cashflow: "paycheck-split-plan",
  debt: "debt-payoff-plan",
  longgame: "retirement-basics",
  knowhow: "free-credit-report",
};

/** Older lead rows hold the retired guide ids; map them so the leads page still shows a title. */
const LEGACY_IDS: Record<string, string> = {
  con_fund_guide: "emergency-fund-starter",
  con_savings_boost: "emergency-fund-starter",
  dex_budget_sheet: "paycheck-split-plan",
  dex_paycheck_split: "paycheck-split-plan",
  str_debt_plan: "debt-payoff-plan",
  str_apr_script: "lower-your-rate-call",
  wis_compound: "retirement-basics",
  wis_retire_basics: "retirement-basics",
  int_credit_report: "free-credit-report",
  int_money_glossary: "free-credit-report",
  cursed_armor_decoder: "work-coverage-questions",
  beneficiary_check: "beneficiary-check",
  party_map: "if-something-happens",
};

export function guideById(id: string | undefined | null): GuidePage | null {
  if (!id) return null;
  const key = LEGACY_IDS[id] ?? id;
  return GUIDE_PAGES.find((p) => p.id === key) ?? null;
}

export const guideForArea = (area: AreaKey): GuidePage => guideById(MONEY_GUIDE_FOR_AREA[area])!;
export const guideForLife = (id: LifeGuideId): GuidePage => guideById(id)!;

export function guidePageUrl(id: string): string {
  return `/guides/${id}`;
}

/** Where the matching PDF is served from (built by scripts/guide-pdf.ts). */
export function guidePdfUrl(id: string): string {
  return `/guides/${id}.pdf`;
}
