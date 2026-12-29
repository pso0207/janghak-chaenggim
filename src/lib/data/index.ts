import rulesJson from "@data/rules.json";
import faqJson from "@data/faq.json";
import sourcesJson from "@data/sources.json";
import { FaqSchema, RulesSchema, SourcesSchema } from "./schema";

export const rules = RulesSchema.parse(rulesJson);
export const faq = FaqSchema.parse(faqJson);
export const sources = SourcesSchema.parse(sourcesJson);

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));

export const courseById = byId(rules.courses);
export const trackById = byId(rules.tracks);
export const questionById = byId(rules.openQuestions);
export const sourceById = byId(sources);
export const faqById = byId(faq);
export const scholarshipById = byId(rules.scholarships);
export const departmentById = byId(rules.departments);

export const courseName = (id: string) => courseById.get(id)?.name ?? id;

const normalize = (s: string) => s.toLowerCase().replace(/[\s()（）\[\]·.,\-_/]/g, "");
const nameIndex = new Map<string, string>([
  ...rules.courses.map((c) => [normalize(c.name), c.id] as const),
  ...Object.entries(rules.courseAliases).map(([alias, id]) => [normalize(alias), id] as const),
]);

/** 띄어쓰기와 괄호만 무시하고 완전히 같은 이름일 때만 과목을 찾는다. */
export const findCourseId = (name: string): string | null =>
  courseById.has(name) ? name : (nameIndex.get(normalize(name)) ?? null);

export type * from "./schema";
