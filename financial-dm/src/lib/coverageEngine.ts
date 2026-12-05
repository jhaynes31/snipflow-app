/**
 * The Life Insurance Check's coverage estimate. `computeCoverage` is a pure
 * function of the person's answers and the config: nothing here is random.
 * This is a rough educational estimate, not a quote or advice.
 */
import {
  COVERAGE_CONFIG,
  type CoverageConfig,
  type CoverageTier,
  type DebtBracket,
  type EducationChoice,
  type EmployerDollars,
  type EmployerMultiple,
  type IncomeBracket,
  type MortgageBracket,
  type PersonalBracket,
  type YoungestAge,
} from "./coverageConfig";

export const DEPENDENT_IDS = ["partner", "kids", "parent", "cosigner", "business", "pets", "solo"] as const;
export type DependentId = (typeof DEPENDENT_IDS)[number];

export interface Dependents {
  members: DependentId[];
  /** Number of kids, 1 to 6 ("6+" is stored as 6). Ignored unless `kids` is a member. */
  kids: number;
  youngest?: YoungestAge;
}

export type EmployerAnswer = EmployerMultiple | EmployerDollars;

export interface LifeAnswers {
  dependents: Dependents;
  /** Kept for John's context; never used in the estimate. */
  age?: string;
  income?: IncomeBracket;
  mortgage?: MortgageBracket;
  debts?: DebtBracket;
  education?: EducationChoice;
  employer?: EmployerAnswer;
  personal?: PersonalBracket;
}

/** The four tiers, plus the case where nobody depends on the person yet. */
export type ResultTier = CoverageTier | "solo";
export type LifeGuideId = "work-coverage-questions" | "beneficiary-check" | "if-something-happens";

export interface CoverageResult {
  /** The four parts of the need, in dollars, before rounding. */
  parts: { D: number; I: number; M: number; E: number };
  /** What the people who depend on them would need. */
  need: number;
  /** What they have today. */
  have: number;
  gap: number;
  employerHave: number;
  personalHave: number;
  tier: ResultTier;
  /** Work coverage is more than half of what they have. */
  mostlyWork: boolean;
  guide: LifeGuideId;
  /** Plain language notes for every "not sure" answer that was counted as something. */
  assumptions: string[];
  solo: boolean;
  hasDependents: boolean;
  sharesObligations: boolean;
  earnsPaycheck: boolean;
  kids: number;
}

export const EMPTY_DEPENDENTS: Dependents = { members: [], kids: 1 };

/** Solo: chose "nobody depends on me", or picked nothing but pets. */
export function isSolo(d: Dependents | undefined): boolean {
  const members = d?.members ?? [];
  if (members.includes("solo")) return true;
  return members.every((m) => m === "pets");
}

export function computeCoverage(a: LifeAnswers, config: CoverageConfig = COVERAGE_CONFIG): CoverageResult {
  const members = new Set(a.dependents?.members ?? []);
  const solo = isSolo(a.dependents);
  const hasKids = !solo && members.has("kids");
  const kids = hasKids ? Math.max(1, Math.min(6, Math.round(a.dependents?.kids || 1))) : 0;
  const hasDependents = !solo && (members.has("partner") || hasKids || members.has("parent"));
  const sharesObligations = hasDependents || (!solo && members.has("cosigner"));
  const earnsPaycheck = a.income !== "none";

  const income = a.income === "none" ? config.caregiverReplacementValue : a.income ? config.incomeMidpoints[a.income] : 0;
  const debts = a.debts ? config.debtMidpoints[a.debts] : 0;
  const mortgage = a.mortgage ? config.mortgageMidpoints[a.mortgage] : 0;
  const years = hasKids ? config.incomeYears[a.dependents?.youngest ?? "under5"] : config.incomeYears.noKids;

  const D = config.finalExpenses + (sharesObligations ? debts : 0);
  const I = hasDependents ? income * years : 0;
  const M = sharesObligations ? mortgage : 0;
  const E = hasKids && a.education ? config.educationPerChild[a.education] * kids : 0;
  const need = D + I + M + E;

  const assumptions: string[] = [];
  let employerHave = 0;
  if (earnsPaycheck) {
    const mult = a.employer && a.employer in config.employerMultiples ? config.employerMultiples[a.employer as EmployerMultiple] : 0;
    employerHave = mult * income;
    if (a.employer === "unsure") assumptions.push("You weren't sure about your work coverage, so we counted it as 1× your salary. Your benefits summary will say for sure.");
  } else {
    employerHave = a.employer && a.employer in config.employerDollarMidpoints ? config.employerDollarMidpoints[a.employer as EmployerDollars] : 0;
    if (a.employer === "unsure") assumptions.push("You weren't sure about coverage through a job, so we counted it as $0. It is worth checking.");
  }
  const personalHave = a.personal ? config.personalMidpoints[a.personal] : 0;
  if (a.personal === "unsure") assumptions.push("You weren't sure about coverage you bought yourself, so we counted it as $0. The policy paperwork will say.");

  const have = employerHave + personalHave;
  const gap = Math.max(0, need - have);
  const mostlyWork = have > 0 && employerHave > have / 2;

  let tier: ResultTier;
  if (solo) tier = "solo";
  else if (need <= 0) tier = "full";
  else {
    const ratio = have / need;
    const t = config.tierThresholds;
    tier = ratio < t.some ? "none" : ratio < t.most ? "some" : ratio < t.full ? "most" : "full";
  }

  const guide: LifeGuideId = mostlyWork ? "work-coverage-questions" : have > 0 ? "beneficiary-check" : "if-something-happens";

  return { parts: { D, I, M, E }, need, have, gap, employerHave, personalHave, tier, mostlyWork, guide, assumptions, solo, hasDependents, sharesObligations, earnsPaycheck, kids };
}

/** Nearest $10,000. */
export function roundTo10k(n: number): number {
  return Math.round(n / 10_000) * 10_000;
}

/** "about $480,000". `floor` keeps the shown value from rounding down to nothing. */
export function approxDollars(n: number, floor = 0): string {
  const rounded = Math.max(floor, roundTo10k(n));
  return `about $${rounded.toLocaleString("en-US")}`;
}

export const TIER_NAME: Record<ResultTier, string> = {
  none: "No coverage yet",
  some: "Some coverage",
  most: "Mostly covered",
  full: "Well covered",
  solo: "Nobody depends on you yet",
};

export const DEPENDENT_META: Record<DependentId, { label: string; icon: string; hint: string }> = {
  partner: { label: "Partner or spouse", icon: "💑", hint: "Counts toward income, mortgage, and debts." },
  kids: { label: "Kids", icon: "🧒", hint: "Counts toward income, mortgage, debts, and education." },
  parent: { label: "A parent you help support", icon: "🧓", hint: "Counts toward income, mortgage, and debts." },
  cosigner: { label: "Someone who co-signed a loan with you", icon: "🤝", hint: "Counts toward debts and the mortgage." },
  business: { label: "A business partner", icon: "🏪", hint: "Doesn't change the numbers; adds a note at the end." },
  pets: { label: "Pets", icon: "🐾", hint: "They count too, just not in dollars." },
  solo: { label: "Nobody depends on me right now", icon: "🧭", hint: "We'll keep this short, then." },
};

/** Short plain-language summary for the leads page, e.g. "Partner, 2 kids, parent". */
export function dependentsSummary(d: Dependents | undefined): string {
  if (!d || d.members.length === 0) return "";
  if (isSolo(d)) return d.members.includes("pets") ? "Nobody (pets only)" : "Nobody";
  const parts: string[] = [];
  for (const m of DEPENDENT_IDS) {
    if (!d.members.includes(m)) continue;
    if (m === "partner") parts.push("partner");
    else if (m === "kids") parts.push(d.kids >= 6 ? "6+ kids" : d.kids === 1 ? "1 kid" : `${d.kids} kids`);
    else if (m === "parent") parts.push("parent");
    else if (m === "cosigner") parts.push("co-signer");
    else if (m === "business") parts.push("business partner");
    else if (m === "pets") parts.push("pets");
  }
  const out = parts.join(", ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}
