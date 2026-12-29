import { rules } from "@/lib/data";
import type { MilestoneItem } from "@/lib/data";

export type ProgramId = "bootcamp" | "sw";
export type Activity = { item: string; option: string; count: number };
export type MilestoneScore = {
  areas: Record<string, number>;
  base: number;
  bonus: number;
  /** 한도 때문에 빠진 점수 */
  lostByCap: number;
  /** SW중심대학만 */
  maxTier?: "S" | "A" | "B" | null;
  tierCount?: number;
  tierMissing?: string[];
  items: Record<string, { raw: number; score: number }>;
  questions: string[];
};

/** 한도를 적용하기 전 점수와 적용한 뒤 점수를 함께 구한다. */
function scoreItem(item: MilestoneItem, activities: Activity[]) {
  const lines = activities
    .filter((a) => a.item === item.id && a.count > 0)
    .flatMap((a) => {
      const option = item.options.find((o) => o.id === a.option);
      return option
        ? [{ raw: option.points * a.count, counted: option.points * Math.min(a.count, option.max) }]
        : [];
    });
  const sum = (key: "raw" | "counted") => lines.reduce((n, l) => n + l[key], 0);
  const counted = item.pickOne ? Math.max(0, ...lines.map((l) => l.counted)) : sum("counted");
  return { raw: sum("raw"), score: Math.min(item.cap, counted) };
}

export function scoreMilestone(programId: ProgramId, activities: Activity[]): MilestoneScore {
  const program = rules.milestones[programId];
  const items: MilestoneScore["items"] = {};
  const areas: Record<string, number> = {};
  const questions: string[] = [];
  let raw = 0;

  for (const area of program.areas) {
    let areaSum = 0;
    for (const item of area.items) {
      const s = scoreItem(item, activities);
      items[item.id] = s;
      areaSum += s.score;
      raw += s.raw;
    }
    areas[area.id] = Math.min(area.cap, areaSum);
    // 한도에 걸렸을 때만 확인할 질문을 띄운다.
    if (area.openQuestion && areaSum > area.cap) questions.push(area.openQuestion);
  }

  const base = Math.min(
    program.baseMax,
    Object.values(areas).reduce((n, v) => n + v, 0),
  );
  let bonus = 0;
  for (const item of program.bonus) {
    const s = scoreItem(item, activities);
    items[item.id] = s;
    bonus += s.score;
  }

  const result: MilestoneScore = { areas, base, bonus, lostByCap: raw - base, items, questions };
  if (program.tierItems) {
    const missing = program.tierItems.filter((id) => !items[id]?.raw);
    const tierCount = program.tierItems.length - missing.length;
    result.tierMissing = missing;
    result.tierCount = tierCount;
    result.maxTier = program.tierNeeds?.find((t) => tierCount >= t.needs)?.tier ?? null;
  }
  return result;
}

export type NextStep = {
  item: MilestoneItem;
  /** 등급 필수인데 아직 안 한 것, 이미 하고 있는 것, 새로 시작할 것 */
  group: "required" | "started" | "new";
  /** 한 번 더 했을 때 실제로 오르는 점수 */
  options: { name: string; gain: number }[];
  /** 이 항목을 한도까지 채웠을 때 오르는 점수 */
  room: number;
};

/** 항목과 영역 한도를 적용해도 기본 점수가 오르는 활동만 고른다. 가산점은 넣지 않는다. */
export function nextSteps(programId: ProgramId, activities: Activity[]): NextStep[] {
  const program = rules.milestones[programId];
  const now = scoreMilestone(programId, activities);
  const gain = (added: Activity[]) => scoreMilestone(programId, mergeActivities([...activities, ...added])).base - now.base;
  const order = { required: 0, started: 1, new: 2 };
  return program.areas
    .flatMap((a) => a.items)
    .map((item): NextStep => ({
      item,
      group: now.tierMissing?.includes(item.id) ? "required" : now.items[item.id].raw > 0 ? "started" : "new",
      options: item.options
        .map((o) => ({ name: o.name, gain: gain([{ item: item.id, option: o.id, count: 1 }]) }))
        .filter((o) => o.gain > 0),
      room: gain(item.options.map((o) => ({ item: item.id, option: o.id, count: o.max }))),
    }))
    .filter((s) => s.room > 0 || s.group === "required")
    .sort((a, b) => order[a.group] - order[b.group] || b.room - a.room);
}

/** 같은 활동을 여러 번 적었으면 횟수를 더한다. 그래야 횟수 한도가 한 번만 걸린다. */
export function mergeActivities(activities: Activity[]): Activity[] {
  const merged = new Map<string, Activity>();
  for (const a of activities) {
    const key = `${a.item}/${a.option}`;
    merged.set(key, { ...a, count: (merged.get(key)?.count ?? 0) + a.count });
  }
  return [...merged.values()];
}

/** 점수를 함께 받을 수 없는 항목을 둘 다 넣었을 때 보여 줄 안내 */
export function overlapNotes(programId: ProgramId, activities: Activity[]): string[] {
  const has = (id: string) => activities.some((a) => a.item === id && a.count > 0);
  return (rules.milestones[programId].overlaps ?? []).filter((o) => has(o.item) && has(o.with)).map((o) => o.note);
}
