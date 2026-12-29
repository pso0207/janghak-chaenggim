import { courseById, departmentById, rules, trackById } from "@/lib/data";
import type { DepartmentId, LevelId } from "@/lib/data";
import { LEVEL_LABEL } from "@/lib/engine/completion";

const LEVEL_ORDER: LevelId[] = ["basic", "mid", "adv", "midImm", "advImm"];
export type CourseRow = { id: string; name: string; levels: LevelId[]; labels: string; seasonal: boolean };
export type CourseGroup = { id: string; title: string; hint: string; rows: CourseRow[] };

/** 학과가 신청할 수 있는 트랙의 과목을 단계별로 묶는다. */
export function courseGroups(department: DepartmentId): CourseGroup[] {
  const levels = new Map<string, Set<LevelId>>();
  for (const t of departmentById.get(department)!.tracks)
    for (const c of trackById.get(t)!.courses) {
      if (!levels.has(c.courseId)) levels.set(c.courseId, new Set());
      levels.get(c.courseId)!.add(c.level);
    }
  const rows: CourseRow[] = rules.courses
    .filter((c) => levels.has(c.id))
    .map((c) => {
      const own = LEVEL_ORDER.filter((l) => levels.get(c.id)!.has(l));
      return {
        id: c.id,
        name: c.name,
        levels: own,
        labels: own.map((l) => LEVEL_LABEL[l]).join(" · "),
        seasonal: c.type === "immersion" || c.id === "ai-sprint",
      };
    });
  const pbl = rows.filter((r) => r.seasonal);
  const first = (l: LevelId) => rows.filter((r) => !r.seasonal && r.levels[0] === l);
  return [
    { id: "pbl", title: "계절학기 PBL", hint: "AI 스프린트와 몰입형 PBL이에요.", rows: pbl },
    { id: "basic", title: "초급 교과목", hint: "고급형을 신청하려면 하나가 필요해요.", rows: first("basic") },
    { id: "mid", title: "중급 교과목", hint: "트랙에 따라 고급으로 인정되는 과목도 있어요.", rows: first("mid") },
    { id: "adv", title: "고급 교과목", hint: "", rows: first("adv") },
  ].filter((g) => g.rows.length);
}

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021];
export const termOptions = (seasonal: boolean) =>
  YEARS.map((y) => ({ year: y, terms: (seasonal ? ["겨울", "여름"] : ["겨울", "2", "여름", "1"]).map((s) => `${y}-${s}`) }));

/** 부족한 과목 후보 옆에 붙이는 편성 시기와 올해 모집 여부 */
export function courseHint(trackId: string, courseId: string): { term: string; offering: string | null; missing: boolean } {
  const entry = trackById.get(trackId)?.courses.find((c) => c.courseId === courseId);
  const course = courseById.get(courseId);
  const missing = rules.notOfferedIn2026List.includes(courseId);
  return {
    term: entry ? `${entry.term} 편성` : "",
    offering: missing
      ? "올해 모집을 찾지 못했어요"
      : course?.offerings2026?.length
        ? `${course.offerings2026.map((t) => t.replace("2026-", "2026 ") + (/여름|겨울/.test(t) ? "계절" : "학기")).join(", ")} 모집`
        : null,
    missing,
  };
}
