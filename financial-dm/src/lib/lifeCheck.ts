/**
 * The Life Insurance Check's questions and copy. Money questions first,
 * coverage questions after. Amounts are brackets on purpose: less friction
 * for the person, less sensitive data stored. Which questions show depends
 * on earlier answers (`when`), so the visible list is always derived from
 * the full answer set.
 */
import type { LifeAnswers, ResultTier } from "./coverageEngine";

export type LifeQuestionKey = "age" | "income" | "mortgage" | "debts" | "education" | "employer" | "personal";

export interface LifeOption {
  id: string;
  text: string;
}

export interface LifeQuestion {
  key: LifeQuestionKey;
  group: "money" | "coverage";
  label: string;
  question: string;
  /** John's line under the question. */
  john: string;
  options: LifeOption[];
  when?: (a: LifeAnswers) => boolean;
}

const o = (id: string, text: string): LifeOption => ({ id, text });

export const LIFE_QUESTIONS: LifeQuestion[] = [
  { key: "age", group: "money", label: "Your age", question: "How old are you?", john: "Just for context. It doesn't change your numbers.", options: [o("Under 25", "Under 25"), o("25 to 34", "25 to 34"), o("35 to 44", "35 to 44"), o("45 to 54", "45 to 54"), o("55+", "55+")] },
  { key: "income", group: "money", label: "Your income", question: "Roughly what do you earn a year?", john: "No exact figures. A rough bracket does the job.", options: [o("lt30", "Under $30k"), o("30_50", "$30k to $50k"), o("50_75", "$50k to $75k"), o("75_100", "$75k to $100k"), o("100_150", "$100k to $150k"), o("150p", "$150k+"), o("none", "I don't earn a paycheck (stay-at-home parent or caregiver)")] },
  { key: "mortgage", group: "money", label: "Your home", question: "What's left on your mortgage?", john: "If you rent, pick the first one.", options: [o("none", "Renting or no mortgage"), o("lt100", "Under $100k"), o("100_200", "$100k to $200k"), o("200_300", "$200k to $300k"), o("300_400", "$300k to $400k"), o("400p", "$400k+")] },
  { key: "debts", group: "money", label: "Other debts", question: "Other debts: car, cards, student loans, personal loans?", john: "Add up the smaller ones. Rough is fine.", options: [o("none", "None"), o("lt10", "Under $10k"), o("10_25", "$10k to $25k"), o("25_50", "$25k to $50k"), o("50_100", "$50k to $100k"), o("100p", "$100k+")] },
  { key: "education", group: "money", label: "Kids' education", question: "Want to help pay for your kids' education?", john: "Some parents cover all of it. Some cover the first year. Both are fine answers.", options: [o("none", "No"), o("some", "Some (community college or trade school, say)"), o("most", "Most of it")], when: (a) => a.dependents.members.includes("kids") && !a.dependents.members.includes("solo") },
  { key: "employer", group: "coverage", label: "Coverage through work", question: "Life insurance through work?", john: "Check your benefits summary if you can. Most plans list it as a multiple of your salary.", options: [o("none", "None"), o("1x", "1× my salary"), o("2x", "2× my salary"), o("3x", "3× or more"), o("unsure", "I have it, but I'm not sure how much")], when: (a) => a.income !== "none" },
  { key: "employer", group: "coverage", label: "Coverage through a job", question: "Life insurance through a job, including a partner's plan that covers you?", john: "Some workplace plans cover a spouse too. If you're not sure, say so and we'll play it safe.", options: [o("none", "None"), o("lt50", "Under $50k"), o("50_100", "$50k to $100k"), o("100_200", "$100k to $200k"), o("200p", "$200k+"), o("unsure", "Not sure")], when: (a) => a.income === "none" },
  { key: "personal", group: "coverage", label: "Your own policy", question: "Any life insurance you bought on your own?", john: "A policy with your own name on the paperwork, separate from work.", options: [o("none", "None"), o("lt100", "Under $100k"), o("100_250", "$100k to $250k"), o("250_500", "$250k to $500k"), o("500_1m", "$500k to $1M"), o("1mp", "$1M+"), o("unsure", "Not sure")] },
];

/** The questions that apply to these answers, in order, for one group. */
export function visibleQuestions(answers: LifeAnswers, group: LifeQuestion["group"]): LifeQuestion[] {
  return LIFE_QUESTIONS.filter((q) => q.group === group && (!q.when || q.when(answers)));
}

/** The chosen option's text for a question key (for the leads page). */
export function optionText(key: LifeQuestionKey, id: string | undefined, answers: LifeAnswers): string {
  if (!id) return "";
  const q = LIFE_QUESTIONS.find((x) => x.key === key && (!x.when || x.when(answers)));
  return q?.options.find((op) => op.id === id)?.text ?? id;
}

export const YOUNGEST_OPTIONS: LifeOption[] = [o("under5", "Under 5"), o("5_12", "5 to 12"), o("13_17", "13 to 17"), o("18p", "18 or older")];

// ── Copy ───────────────────────────────────────────────────────────

export const DEPENDENTS_PROMPT = "Who counts on you? Pick everyone who does.";
export const PETS_LINE = "They count too. They won't change your numbers, but they'd judge you for leaving them out.";
export const SOLO_LINE = "Nobody yet. We'll keep this short, then.";
export const YOUNGEST_PROMPT = "How old is your youngest?";
export const DEPENDENTS_BUTTON = "That's everyone";

export const PART_LABELS = { D: "Debts and final expenses", I: "Income to replace", M: "Mortgage", E: "Education" } as const;
export const SOLO_PART_LABEL = "Final expenses (everyone leaves some)";

export const TIER_COPY: Record<ResultTier, string> = {
  full: "Well covered. The people who count on you would be okay. Worth a look whenever life changes, but you're in good shape.",
  most: "Mostly covered. Solid protection, with a gap a big enough hit could find.",
  some: "Some coverage. It's a start, but a big hit would get through.",
  none: "No coverage yet. That's more fixable than most people think, and cheaper the younger and healthier you are when you apply.",
  solo: "Nobody depends on you right now, so you may not need much yet. Just know that changes fast: a partner, a kid, a mortgage, or co-signing a loan. Coverage is generally cheaper the younger and healthier you are when you apply.",
};
export const TIER_ICON: Record<ResultTier, string> = { full: "🛡️", most: "🟢", some: "🟡", none: "⚪", solo: "🧭" };
export const MOSTLY_WORK_LINE = "Heads up: most of what you have is through work. Work coverage usually ends, or has to be converted, when you leave the job.";
export const GAP_LABEL = "The gap";
export const NO_GAP_LINE = "No gap. What you have covers the whole need.";
export const BUSINESS_NOTE = "You have a business partner. It is worth asking about coverage that protects the business if something happens to one of you.";
/** DRAFT: John, and his agency or carrier compliance if required, must approve. */
export const RESULTS_DISCLAIMER =
  "This is a rough educational estimate based on a common rule of thumb called the DIME method (debts, income, mortgage, education). It isn't a quote, a recommendation, or financial advice, and it doesn't account for things like savings, Social Security survivor benefits, or your family's specific plans. A licensed agent can do a personalized review.";
export const COVERAGE_LEAD_LINE = "Tell John where to send your free guide, picked from your answers.";
