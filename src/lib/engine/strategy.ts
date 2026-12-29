import { departmentById, rules, scholarshipById } from "@/lib/data";
import type { ScholarshipId } from "@/lib/data";
import { judgeCompletion, type CompletionResult, type Profile, type Reason, type Status } from "./completion";

export type Strategy = { mustChoose: boolean; optionsMaxAmount: number[]; questions: string[] };

export type MilestoneEligibility = { status: Status; reason: Reason; questions: string[] };

export type Judgement = {
  basic: CompletionResult;
  intermediate: CompletionResult;
  advanced: CompletionResult;
  milestoneBootcamp: MilestoneEligibility;
  milestoneSw: MilestoneEligibility;
  strategy: Strategy;
  /** 지금 신청할 수 있는 금액의 최댓값. 이수 장학금은 한 단계만 센다. */
  maxNow: number;
  /** 확인이 필요한 것까지 모두 인정됐을 때의 최댓값 */
  maxIfConfirmed: number;
};

const amount = (id: ScholarshipId) => scholarshipById.get(id)?.maxAmount ?? 0;

export function judge(profile: Profile): Judgement {
  const basic = judgeCompletion(profile, "basic");
  const intermediate = judgeCompletion(profile, "intermediate");
  const advanced = judgeCompletion(profile, "advanced");

  const completions = [basic, intermediate, advanced];
  const has = (s: Status) => completions.some((c) => c.courseStatus === s);
  const milestoneBootcamp: MilestoneEligibility = !scholarshipById
    .get("milestone-bootcamp")!
    .grades.includes(profile.grade)
    ? { status: "not_target", reason: "grade", questions: [] }
    : has("ready") || has("check")
      ? { status: "ready", reason: null, questions: [] }
      : { status: "short", reason: "needs_completion", questions: [] };

  const milestoneSw: MilestoneEligibility = departmentById.get(profile.department)!.swMilestone
    ? { status: "collecting", reason: null, questions: ["sw-schedule"] }
    : { status: "not_target", reason: "department", questions: [] };

  const open = (s: Status) => s === "ready" || s === "check";
  const options = [
    { r: advanced, amount: amount("completion-advanced") },
    { r: intermediate, amount: amount("completion-intermediate") },
  ].filter((o) => open(o.r.status));
  const mustChoose = options.length === 2;
  const strategy: Strategy = {
    mustChoose,
    optionsMaxAmount: options.map((o) => o.amount),
    questions: [
      ...new Set([
        ...options.flatMap((o) => o.r.questions),
        ...(mustChoose && !rules.openQuestions.find((q) => q.id === "two-year-rule")?.answer ? ["two-year-rule"] : []),
      ]),
    ],
  };

  const best = (statuses: Status[]) =>
    Math.max(0, ...options.filter((o) => statuses.includes(o.r.status)).map((o) => o.amount));
  const milestone = milestoneBootcamp.status === "ready" ? amount("milestone-bootcamp") : 0;

  return {
    basic,
    intermediate,
    advanced,
    milestoneBootcamp,
    milestoneSw,
    strategy,
    maxNow: best(["ready"]) + milestone,
    maxIfConfirmed: best(["ready", "check"]) + milestone,
  };
}
