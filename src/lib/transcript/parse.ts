import { rules } from "@/lib/data";
import type { DepartmentId } from "@/lib/data";

/** 성적표에서 과목과 수강 시기만 찾는다. 이름, 학번, 성적은 결과에 넣지 않는다. */
export type FoundCourse = {
  courseId: string;
  /** 찾지 못했거나 여러 개로 읽히면 빈 문자열. 학생이 고른다. */
  term: string;
  /** 이름이 똑같지 않을 때 성적표에 적힌 말 */
  readAs: string | null;
  note: "similar" | "failed" | null;
};
export type Transcript = { courses: FoundCourse[]; departments: DepartmentId[] };

export const normalizeName = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[([]\d{1,3}[)\]]/g, "")
    .replace(/[\s·ㆍ・.,_\-/&()[\]]/g, "")
    .toLowerCase();

const NAMES = new Map<string, string>([
  ...rules.courses.map((c) => [normalizeName(c.name), c.id] as const),
  ...Object.entries(rules.courseAliases).map(([alias, id]) => [normalizeName(alias), id] as const),
]);
const PARTIAL = [...NAMES.keys()].filter((n) => /[가-힣]{3}/.test(n)).sort((a, b) => b.length - a.length);
const SEASONAL = new Set(rules.courses.filter((c) => c.type === "immersion" || c.id === "ai-sprint").map((c) => c.id));
const SEASON: Record<string, string> = { "1": "1", "2": "2", 여름: "여름", 하계: "여름", 하기: "여름", 겨울: "겨울", 동계: "겨울", 동기: "겨울" };

const TERM = /(20\d{2})\s*(?:학년도|년도|년)?\s*[-./]?\s*(?:제\s*)?(?:([12])\s*학기|(여름|하계|하기|겨울|동계|동기)\s*(?:계절|학기|수업))/g;
/** 2025-1처럼 줄여 쓴 것. 2025-01-06 같은 날짜는 빼야 한다. */
const SHORT_TERM = /(?<![\d./-])(20\d{2})\s*[-./]\s*([12]|여름|겨울)(?!\s*[\d./월-])/g;
/** 표에서 연도와 학기가 다른 칸에 있는 것 */
const SPLIT_TERM = /(?<=^|\s)(20\d{2})\s+([12]|여름|겨울)(?=\s|$)/g;
const YEAR_ONLY = /(20\d{2})\s*학년도/;
const SEMESTER_ONLY = /(?<=^|\s)(?:제\s*)?(?:([12])\s*학기|(여름|하계|겨울|동계)\s*(?:계절|학기))/;

export function termsIn(line: string): string[] {
  const text = line.normalize("NFKC").replace(/\s+/g, " ");
  for (const re of [TERM, SHORT_TERM, SPLIT_TERM]) {
    const found = [...text.matchAll(re)].map((m) => `${m[1]}-${SEASON[m[2] ?? m[3]]}`);
    if (found.length) return [...new Set(found)];
  }
  return [];
}

const FAILED = /^(?:F|U|W|철회|수강철회|수강취소|취소|포기)$/i;
/** 과목명 옆에 붙어도 이름의 일부가 아닌 말: 과목 번호, 학점, 성적, 이수 구분 */
const NEUTRAL = /^(?:[^가-힣]*\d[^가-힣]*|[A-DFSUPW][+0-]?|[^가-힣a-z0-9]+|(?:전공|전필|전선|교양|교필|교선|일반|일선|필수|선택|기초|재수강|계절|정규|여름|겨울|하계|동계|취득|철회|수강).*|제?\d학기.*|\d{4}학년도.*)$/i;

type Hit = { courseId: string; exact: boolean; readAs: string; start: number; end: number };

function coursesIn(line: string): { hits: Hit[]; tokens: string[] } {
  const tokens: string[] = [];
  const cellOf: number[] = [];
  line
    .normalize("NFKC")
    .split(/\t| {2,}/)
    .forEach((cell, i) => {
      for (const t of cell.split(/\s+/).filter(Boolean)) {
        tokens.push(t);
        cellOf.push(i);
      }
    });
  const hits: Hit[] = [];
  for (let i = 0; i < tokens.length; i++) {
    let end = i;
    while (end < tokens.length && cellOf[end] === cellOf[i] && end - i < 7) end++;
    let hit: Hit | null = null;
    for (let j = end; j > i && !hit; j--) {
      const id = NAMES.get(normalizeName(tokens.slice(i, j).join("")));
      if (!id) continue;
      const touches = (k: number) => k >= 0 && k < tokens.length && cellOf[k] === cellOf[i] && !NEUTRAL.test(tokens[k]);
      const before = touches(i - 1);
      const after = touches(j);
      hit = {
        courseId: id,
        exact: !before && !after,
        readAs: tokens.slice(before ? i - 1 : i, after ? j + 1 : j).join(" "),
        start: i,
        end: j,
      };
    }
    if (!hit) {
      const name = normalizeName(tokens[i]);
      const part = PARTIAL.find((n) => name.includes(n));
      if (part) hit = { courseId: NAMES.get(part)!, exact: false, readAs: tokens[i], start: i, end: i + 1 };
    }
    if (hit) {
      hits.push(hit);
      i = hit.end - 1;
    }
  }
  return { hits, tokens };
}

export const hasCourse = (text: string) => coursesIn(text).hits.length > 0;

const SEASON_ORDER = ["1", "여름", "2", "겨울"];
const termRank = (t: string) => (t ? Number(t.slice(0, 4)) * 10 + SEASON_ORDER.indexOf(t.slice(5)) : 0);
const noteRank = { failed: 0, similar: 1, none: 2 };

/** 한 줄에 한 행. 칸은 탭이나 두 칸 이상 띄어쓰기로 나뉜다. */
export function parseTranscript(lines: string[]): Transcript {
  const best = new Map<string, FoundCourse>();
  let current = "";
  let year = "";
  for (const line of lines) {
    const terms = termsIn(line);
    const { hits, tokens } = coursesIn(line);
    const flat = line.normalize("NFKC").replace(/\s+/g, " ");
    // 두 학기가 한 줄에 나란히 있으면 어느 쪽인지 알 수 없으므로 비워 둔다.
    if (terms.length) current = terms.length === 1 ? terms[0] : "";
    else {
      const semester = flat.match(SEMESTER_ONLY);
      if (semester && year) current = `${year}-${SEASON[semester[1] ?? semester[2]]}`;
    }
    year = flat.match(YEAR_ONLY)?.[1] ?? (current ? current.slice(0, 4) : year);

    hits.forEach((h, i) => {
      const rest = tokens.slice(h.end, hits[i + 1]?.start ?? tokens.length);
      const seasonal = /여름|겨울/.test(current);
      const found: FoundCourse = {
        courseId: h.courseId,
        // PBL은 계절학기에만 열리므로 정규학기로 읽혔으면 학생에게 맡긴다.
        term: SEASONAL.has(h.courseId) && !seasonal ? "" : current,
        readAs: h.exact ? null : h.readAs,
        note: rest.some((t) => FAILED.test(t)) ? "failed" : h.exact ? null : "similar",
      };
      const old = best.get(h.courseId);
      const score = (f: FoundCourse) => noteRank[f.note ?? "none"] * 1e6 + termRank(f.term);
      if (!old || score(found) > score(old)) best.set(h.courseId, found);
    });
  }
  const all = normalizeName(lines.join(""));
  return {
    courses: [...best.values()],
    // "정보컴퓨터공학부·인공지능전공"처럼 묶인 이름은 하나만 있어도 같은 학과로 본다.
    departments: rules.departments
      .filter((d) => d.id !== "other" && d.name.split("·").some((part) => all.includes(normalizeName(part.split(" ").at(-1)!))))
      .map((d) => d.id),
  };
}
