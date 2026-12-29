import { z } from "zod";

export const Level = z.enum(["basic", "mid", "adv", "midImm", "advImm"]);
export const Stage = z.enum(["basic", "intermediate", "advanced"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Option = z.object({ id: z.string(), name: z.string(), points: z.number(), max: z.number() });
const Item = z.object({
  id: z.string(),
  name: z.string(),
  cap: z.number(),
  evidence: z.string(),
  options: z.array(Option).min(1),
  pickOne: z.boolean().optional(),
});
const Area = z.object({
  id: z.string(),
  name: z.string(),
  cap: z.number(),
  openQuestion: z.string().optional(),
  items: z.array(Item).min(1),
});
const Program = z.object({
  name: z.string(),
  baseMax: z.number(),
  source: z.string(),
  period: z.array(z.string()).optional(),
  registerUrl: z.url(),
  evidenceNote: z.string().optional(),
  /** 등급별로 필요한 필수 활동 가짓수. 높은 등급부터 적는다. */
  tierItems: z.array(z.string()).optional(),
  tierNeeds: z.array(z.object({ tier: z.enum(["S", "A", "B"]), needs: z.number() })).optional(),
  tierQuestion: z.string().optional(),
  /** 함께 점수를 받을 수 없는 항목 */
  overlaps: z.array(z.object({ item: z.string(), with: z.string(), note: z.string() })).optional(),
  areas: z.array(Area).min(1),
  bonus: z.array(Item),
});

export const RulesSchema = z.object({
  asOf: isoDate,
  timezone: z.literal("Asia/Seoul"),
  catalogVersion: z.number(),
  academicYear: z.string(),
  departments: z.array(
    z.object({
      id: z.enum(["cse", "ie", "ds", "other"]),
      name: z.string(),
      short: z.string(),
      tracks: z.array(z.string()).min(1),
      swMilestone: z.boolean(),
    }),
  ),
  tracks: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      target: z.string(),
      contact: z.string(),
      courses: z.array(
        z.object({ courseId: z.string(), level: Level, term: z.string(), openQuestion: z.string().optional() }),
      ),
    }),
  ),
  courses: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.enum(["course", "immersion"]),
      coursePbl: z.boolean(),
      coursePblTracks: z.array(z.string()).optional(),
      offerings2026: z.array(z.string()).nullable(),
    }),
  ),
  courseAliases: z.record(z.string(), z.string()),
  notOfferedIn2026List: z.array(z.string()),
  models: z.array(
    z.object({
      id: z.string(),
      stage: Stage,
      name: z.string(),
      slots: z.array(z.object({ level: Level, count: z.number().int().positive() })),
      mustInclude: z.array(z.string()).optional(),
      requireCoursePbl: z.boolean().optional(),
    }),
  ),
  completion: z.object({
    recentFromYear: z.number(),
    recentRatio: z.number(),
    immersionWeight: z.number(),
    scholarshipGrades: z.array(z.number()),
    gradeFixedOn: isoDate,
    source: z.string(),
  }),
  scholarships: z.array(
    z.object({
      id: z.enum(["completion-intermediate", "completion-advanced", "milestone-bootcamp", "milestone-sw"]),
      name: z.string(),
      maxAmount: z.number().nullable(),
      grades: z.array(z.number()),
      applyFrom: isoDate.nullable(),
      applyUntil: isoDate.nullable(),
      supplementFrom: isoDate.nullable(),
      supplementUntil: isoDate.nullable(),
      applyUrl: z.url(),
      supplementUrl: z.url().nullable(),
      applyDocs: z.array(z.string()),
      supplementDocs: z.array(z.string()),
      openQuestions: z.array(z.string()),
      sources: z.array(z.string()).min(1),
    }),
  ),
  basicCertificate: z.object({
    applyUntil: z.array(isoDate),
    docs: z.array(z.string()),
    openQuestion: z.string(),
    sources: z.array(z.string()),
    applyUrl: z.url(),
  }),
  milestoneAward: z.object({
    tiers: z.array(z.object({ tier: z.string(), amount: z.number(), seats: z.number() })),
    review: z.array(isoDate),
    payout: z.string(),
    source: z.string(),
  }),
  contacts: z.record(
    z.string(),
    z.object({ label: z.string(), phone: z.string(), email: z.string().nullable() }),
  ),
  openQuestions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      why: z.string(),
      ask: z.string(),
      contact: z.string(),
      sources: z.array(z.string()).min(1),
      answer: z.string().nullable(),
      answeredOn: isoDate.nullable(),
    }),
  ),
  milestones: z.object({ bootcamp: Program, sw: Program }),
});

export const FaqSchema = z.array(
  z.object({
    id: z.string(),
    category: z.string(),
    question: z.string(),
    aliases: z.array(z.string()),
    answer: z.string(),
    status: z.enum(["confirmed", "partial", "unknown"]),
    sources: z.array(z.string()),
    openQuestions: z.array(z.string()).default([]),
    contact: z.string(),
    link: z.string().optional(),
  }),
);

export const SourcesSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    url: z.url(),
    publishedOn: isoDate.nullable(),
    publisher: z.string(),
    checkedOn: isoDate,
  }),
);

export type Rules = z.infer<typeof RulesSchema>;
export type Faq = z.infer<typeof FaqSchema>[number];
export type Source = z.infer<typeof SourcesSchema>[number];
export type LevelId = z.infer<typeof Level>;
export type StageId = z.infer<typeof Stage>;
export type DepartmentId = Rules["departments"][number]["id"];
export type ScholarshipId = Rules["scholarships"][number]["id"];
export type MilestoneProgram = Rules["milestones"]["bootcamp"];
export type MilestoneItem = MilestoneProgram["bonus"][number];
