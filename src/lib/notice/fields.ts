import { rules, scholarshipById } from "@/lib/data";

export type Change = { path: string; label: string; oldValue: string; newValue: string; quote: string };

type Kind = "won" | "date" | "percent" | "count" | "seats";
type Field = {
  path: string;
  label: string;
  kind: Kind;
  current: string;
  /** 이 낱말이 모두 있는 문장에서만 값을 찾는다. */
  when: RegExp[];
  not?: RegExp;
  pick: RegExp;
};

const s = (id: "completion-intermediate" | "completion-advanced" | "milestone-bootcamp") => scholarshipById.get(id)!;
const tier = (t: string) => rules.milestoneAward.tiers.find((x) => x.tier === t)!;
const DATE = /(?:(20\d{2})\s*[년.-]\s*)?(\d{1,2})\s*[월./-]\s*(\d{1,2})\s*일?/;
const DATE_AFTER_TILDE = new RegExp("(?:~|부터|까지는)\\s*(?:\\([월화수목금토일]\\))?\\s*" + DATE.source);
const MONEY = /(\d[\d,]*)\s*(만\s*원|원)/;

/** 공지와 견줘 볼 값. path는 data/rules.json 안의 자리를 가리킨다. */
export const FIELDS: Field[] = [
  { path: "scholarships.completion-advanced.maxAmount", label: "고급형 최대 금액", kind: "won", current: String(s("completion-advanced").maxAmount), when: [/고급형/, MONEY], pick: /고급형[^\d]{0,15}(\d[\d,]*)\s*(만\s*원|원)/ },
  { path: "scholarships.completion-intermediate.maxAmount", label: "중급형 최대 금액", kind: "won", current: String(s("completion-intermediate").maxAmount), when: [/중급형/, MONEY], pick: /중급형[^\d]{0,15}(\d[\d,]*)\s*(만\s*원|원)/ },
  { path: "scholarships.completion.applyUntil", label: "중급형·고급형 신청 마감", kind: "date", current: s("completion-advanced").applyUntil!, when: [/신청/, /기간|마감|까지/, DATE], not: /보완|마일스톤|초급|발급/, pick: DATE },
  { path: "scholarships.completion.supplementUntil", label: "서류 보완 마감", kind: "date", current: s("completion-advanced").supplementUntil!, when: [/보완/, DATE], not: /발급/, pick: DATE },
  { path: "completion.gradeFixedOn", label: "성적증명서 인정 발급일", kind: "date", current: rules.completion.gradeFixedOn, when: [/성적증명서/, /이후/, DATE], pick: DATE },
  { path: "completion.recentRatio", label: "최근 과목 비율", kind: "percent", current: String(rules.completion.recentRatio * 100), when: [/과목/, /%|퍼센트/], pick: /(\d{1,3})\s*(?:%|퍼센트)/ },
  { path: "completion.recentFromYear", label: "최근 과목 기준 연도", kind: "count", current: String(rules.completion.recentFromYear), when: [/수강|이수/, /20\d{2}년?\s*이후/], pick: /(20\d{2})년?\s*이후/ },
  { path: "completion.immersionWeight", label: "몰입형 인정 과목 수", kind: "count", current: String(rules.completion.immersionWeight), when: [/몰입형/, /\d\s*과목/, /인정|간주|환산/], pick: /몰입형[^\d]*(?:1\s*과목[^\d]*)?(\d)\s*과목/ },
  { path: "scholarships.milestone-bootcamp.applyUntil", label: "마일스톤 신청 마감", kind: "date", current: s("milestone-bootcamp").applyUntil!, when: [/마일스톤/, /신청|접수/, DATE], pick: DATE },
  ...["S", "A", "B"].map((t): Field => ({ path: `milestoneAward.tiers.${t}.amount`, label: `마일스톤 ${t}등급 금액`, kind: "won", current: String(tier(t).amount), when: [new RegExp(`${t}\\s*등급`), MONEY], pick: new RegExp(`${t}\\s*등급[^\\d]{0,12}(\\d[\\d,]*)\\s*(만\\s*원|원)`) })),
  ...["S", "A", "B"].map((t): Field => ({ path: `milestoneAward.tiers.${t}.seats`, label: `마일스톤 ${t}등급 인원`, kind: "seats", current: String(tier(t).seats), when: [new RegExp(`${t}\\s*등급`), /\d\s*명/], pick: new RegExp(`${t}\\s*등급[^A-Z]*?(\\d+)\\s*명`) })),
];
const fieldByPath = new Map(FIELDS.map((f) => [f.path, f]));

/** 날짜 범위("12월 1일 ~ 12월 28일")에서는 끝 날짜를 쓴다. */
function lastDate(sentence: string, currentYear: string) {
  const ranged = sentence.match(DATE_AFTER_TILDE) ?? [...sentence.matchAll(new RegExp(DATE, "g"))].at(-1);
  if (!ranged) return null;
  const firstYear = sentence.match(/20\d{2}(?=\s*[년.-])/)?.[0];
  const [, y, m, d] = ranged;
  if (+m < 1 || +m > 12 || +d < 1 || +d > 31) return null;
  return `${y ?? firstYear ?? currentYear}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function readValue(f: Field, sentence: string): string | null {
  if (f.kind === "date") return lastDate(sentence, f.current.slice(0, 4));
  const m = sentence.match(f.pick);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return String(f.kind === "won" && m[2]?.startsWith("만") ? n * 10_000 : n);
}

export const splitSentences = (notice: string) =>
  notice
    .split(/\n|(?<=[.!?])\s+(?=[가-힣A-Z※○●□■-])/)
    .map((x) => x.trim())
    .filter(Boolean);

export function display(path: string, value: string) {
  const kind = fieldByPath.get(path)?.kind;
  if (kind === "won") return Number(value) % 10_000 === 0 ? `${Number(value) / 10_000}만 원` : `${Number(value).toLocaleString("ko-KR")}원`;
  if (kind === "percent") return `${value}%`;
  if (kind === "seats") return `${value}명`;
  if (path === "completion.immersionWeight") return `${value}과목`;
  return value;
}

const FORMAT: Record<Kind, RegExp> = { won: /^\d+$/, date: /^20\d{2}-\d{2}-\d{2}$/, percent: /^\d{1,3}$/, count: /^\d{1,4}$/, seats: /^\d{1,3}$/ };

/**
 * 모델이나 규칙이 뽑은 후보를 거른다. 인용문이 공지에 글자 그대로 없거나,
 * 아는 자리가 아니거나, 형식이 다르거나, 값이 그대로면 버린다.
 */
export function acceptChanges(notice: string, raw: { path: string; newValue: string; quote: string }[]): Change[] {
  const seen = new Set<string>();
  return raw.flatMap((c) => {
    const f = fieldByPath.get(c.path);
    const quote = c.quote.trim();
    if (!f || !quote || !notice.includes(quote) || !FORMAT[f.kind].test(c.newValue) || c.newValue === f.current || seen.has(f.path)) return [];
    seen.add(f.path);
    return [{ path: f.path, label: f.label, oldValue: f.current, newValue: c.newValue, quote }];
  });
}

/** AI 없이 공지에서 값을 찾는다. 문장 표현이 많이 다르면 놓칠 수 있다. */
export function compareByRules(notice: string): Change[] {
  const sentences = splitSentences(notice);
  return acceptChanges(
    notice,
    FIELDS.flatMap((f) => {
      const sentence = sentences.find((x) => f.when.every((re) => re.test(x)) && !f.not?.test(x) && readValue(f, x) !== null);
      return sentence ? [{ path: f.path, newValue: readValue(f, sentence)!, quote: sentence }] : [];
    }),
  );
}
