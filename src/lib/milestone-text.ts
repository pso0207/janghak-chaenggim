import type { MilestoneItem } from "@/lib/data";

/** 2026-11 → 2026년 11월 */
export const formatMonth = (month: string) => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;

export const plainName = (name: string) => name.replace(/^\[.*?\]\s*/, "");

/** 등록 화면에 옮겨 적을 문구 */
export function phraseFor(item: MilestoneItem, option: string, count: number, extra: { month?: string; title?: string } = {}) {
  return [
    `활동: ${item.name}`,
    `구분: ${option}`,
    `횟수: ${count}`,
    ...(extra.month ? [`시기: ${formatMonth(extra.month)}`] : []),
    extra.title ? `제목: ${extra.title}` : `제목 예시: ${plainName(item.name)} - ${option}`,
  ].join("\n");
}
