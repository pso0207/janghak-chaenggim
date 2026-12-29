const DAY = ["일", "월", "화", "수", "목", "금", "토"];

/** 2026-12-31 → 12월 31일(목) */
export function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DAY[d.getUTCDay()]})`;
}

export function formatDday(days: number) {
  if (days < 0) return "마감";
  return days === 0 ? "오늘" : `D-${days}`;
}

const SEASON: Record<string, string> = { "1": "1학기", "2": "2학기", 여름: "여름계절", 겨울: "겨울계절" };
/** 2026-여름 → 2026 여름계절 */
export function formatTerm(term: string) {
  const [year, season] = term.split("-");
  return `${year} ${SEASON[season] ?? season}`;
}
