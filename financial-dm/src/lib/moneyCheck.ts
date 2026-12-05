/**
 * The Money Check-Up: ten questions, five areas, and plain words for the
 * result. Scoring itself lives in moneyProfile.ts; this file is the copy
 * and the question list, so John can change wording without touching logic.
 */
import type { AnswerOption, Answers, AreaKey, Modifiers, ProfileQuestion } from "./moneyProfile";

export interface MoneyOption extends AnswerOption {
  text: string;
  points: number;
  modifiers?: Modifiers;
}

export interface MoneyQuestion extends ProfileQuestion {
  key: string;
  label: string;
  question: string;
  /** John's line under the question, plain and kind. */
  john: string;
  options: MoneyOption[];
}

function opts(texts: [string, string, string, string], points: [number, number, number, number], area?: AreaKey, mods?: [number, number, number, number]): MoneyOption[] {
  return texts.map((text, i) => ({ id: `o${i + 1}`, label: text, text, points: points[i], modifiers: area && mods && mods[i] !== 0 ? { [area]: mods[i] } : undefined }));
}

export const MONEY_QUESTIONS: MoneyQuestion[] = [
  { key: "emergency_fund", label: "Emergency savings", question: "If you lost your income today, how many months could you cover your bills?", john: "Most people say less than one. There is no wrong answer here, only a starting point.", options: opts(["I live paycheck to paycheck", "1 to 3 months", "3 to 6 months", "6 months or more"], [0, 4, 7, 10], "cushion", [-2, -1, 1, 2]) },
  { key: "budgeting", label: "Budgeting", question: "Do you know where your money goes each month?", john: "Not whether you have a spreadsheet. Just whether the number at the end of the month surprises you.", options: opts(["No idea", "Roughly, from memory", "I check now and then", "I track it every month"], [0, 3, 7, 10], "cashflow", [-2, -1, 1, 2]) },
  { key: "debt_burden", label: "Debt", question: "How much of your monthly take-home pay goes to debt payments?", john: "Car, cards, student loans, personal loans. A rough guess is fine.", options: opts(["More than half", "30% to 50%", "10% to 30%", "Under 10%, or no debt"], [0, 3, 7, 10], "debt", [-2, -1, 1, 3]) },
  { key: "credit_awareness", label: "Credit", question: "Do you know your credit score range?", john: "You can look for free, and looking never lowers it.", options: opts(["I'm afraid to look", "Below 600", "600 to 700", "700 or higher"], [0, 3, 7, 10], "knowhow", [-2, -1, 1, 2]) },
  { key: "retirement", label: "Retirement", question: "Are you saving anything for retirement?", john: "A 401(k) at work, an IRA, anything with your name on it.", options: opts(["Not yet", "Just started", "Every paycheck, steadily", "As much as the rules allow"], [0, 3, 7, 10], "longgame", [-1, 0, 1, 1]) },
  { key: "investing", label: "Investing", question: "If you invest, is the money spread out or all in one place?", john: "One company's stock is one place. A broad index fund is many places at once.", options: opts(["I don't invest, or it's all in one thing", "One type of investment", "A few different things", "Spread across many"], [0, 3, 7, 10], "longgame", [-1, 0, 1, 1]) },
  { key: "insurance", label: "Insurance", question: "Do you have the insurance your life actually needs (health, life, home or renters)?", john: "Enough that one bad day doesn't undo a good year.", options: opts(["No, I'm not covered", "Some, with gaps", "Mostly covered", "Covered where it counts"], [0, 3, 7, 10], "cushion", [-1, 0, 0, 1]) },
  { key: "financial_goals", label: "Goals", question: "Do you have money goals written down?", john: "A note on your phone counts.", options: opts(["No goals yet", "Ideas in my head", "A couple written down", "Written down, with dates"], [0, 3, 7, 10], "knowhow", [-1, 0, 0, 1]) },
  { key: "estate_planning", label: "Paperwork", question: "Do you have a will, or beneficiaries named on your accounts?", john: "This one is less about money and more about the people who would have to sort it out.", options: opts(["Nothing yet", "I've thought about it", "Beneficiaries named, or a basic will", "A will and the rest in order"], [0, 3, 7, 10], "longgame", [-1, 0, 0, 1]) },
  { key: "net_worth", label: "Direction", question: "Year over year, is what you own minus what you owe going up?", john: "Nobody tracks this at first. A rough feel is fine.", options: opts(["Going down, or I don't know", "About the same", "Growing slowly", "Growing steadily"], [0, 3, 7, 10], "cashflow", [-1, 0, 0, 1]) },
];

/** Points per question key from answers held as option ids. */
export function scoresFromAnswers(answers: Answers): Record<string, number> {
  const out: Record<string, number> = {};
  for (const q of MONEY_QUESTIONS) {
    const opt = q.options.find((o) => o.id === answers[q.key]);
    if (opt) out[q.key] = opt.points;
  }
  return out;
}

export function computeScore(scores: Record<string, number>): number {
  const total = Object.values(scores).reduce((sum, v) => sum + (Number(v) || 0), 0);
  return Math.max(0, Math.min(100, Math.round(total)));
}

/** A short tip per question, by how the answer scored. Edit here; no code changes needed. */
export const TIPS: Record<string, { high: string; mid: string; low: string }> = {
  emergency_fund: { high: "A real cushion. That is what turns a bad day into a bad week instead of a bad year.", mid: "You have a start. Aim for three months of must-pay bills, then six if one income carries the house.", low: "Start with one month of must-pay bills. Even $25 a payday, moved automatically, gets there." },
  budgeting: { high: "You know where every dollar goes. That is rarer than you think.", mid: "Pick one month and write down every bill and every card charge. The surprises are the point.", low: "First step: track one week of spending. Awareness beats willpower." },
  debt_burden: { high: "Debt does not get a vote in your month. Keep it that way.", mid: "Pick an order, smallest balance or highest rate, and send every extra dollar to the one at the top.", low: "List every debt with its rate and minimum. Knowing the number is the first win." },
  credit_awareness: { high: "You know your number. Keep paying on time and keep balances low; that is most of the score.", mid: "Pull your free reports at AnnualCreditReport.com and check for mistakes. About 1 in 5 reports has one.", low: "Looking never hurts the score. Pull the free report once and see where you stand." },
  retirement: { high: "Future you is covered. Turn on auto-increase if your plan has it.", mid: "Raise your contribution by 1%. Small enough not to feel, big enough to matter in 30 years.", low: "If work offers a match, that is a raise you are turning down. Start there, even at 1%." },
  investing: { high: "Spread out and steady. The long game is working.", mid: "A broad, low-cost index fund spreads one dollar across hundreds of companies.", low: "You do not need to pick winners. One broad index fund is how most people start." },
  insurance: { high: "Covered where it counts. Check it again whenever life changes.", mid: "Find the gap: health, life if someone depends on you, renters or home. Close the biggest one first.", low: "Renters insurance costs about the same as a streaming plan. Health coverage comes before everything else." },
  financial_goals: { high: "Written down, with dates. That is a plan, not a wish.", mid: "Give each goal a number and a date. 'Save $1,000 by June' beats 'save more.'", low: "Write one goal tonight with a date on it. One is enough to start." },
  estate_planning: { high: "The people you love will not have to guess. That is a gift.", mid: "Check the beneficiary on every account. It usually overrides a will.", low: "Name a beneficiary on your bank and retirement accounts this week. It takes minutes and costs nothing." },
  net_worth: { high: "Growing steadily. Keep the habits that got you here.", mid: "Add a little to savings or extra debt payoff each month and the line keeps bending up.", low: "List what you own and what you owe once. The number is just a starting line." },
};
