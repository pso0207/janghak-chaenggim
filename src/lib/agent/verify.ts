import type { ToolOutcome } from "./types";

const pad = (n: string) => n.padStart(2, "0");

/**
 * 글에서 금액, 날짜, 비율, 점수, 전화번호를 뽑아 같은 뜻이면 같은 값이 되게 맞춘다.
 * "50만 원"과 "500,000원", "1월 10일"과 "2027-01-10"은 같은 것으로 본다.
 */
export function extractFacts(text: string): Set<string> {
  const facts = new Set<string>();
  let rest = text.replace(/(\d),(?=\d{3})/g, "$1");
  const take = (re: RegExp, make: (...groups: string[]) => string | string[]) => {
    rest = rest.replace(re, (...args) => {
      const groups = args.slice(1, -2) as string[];
      for (const fact of [make(...groups)].flat()) facts.add(fact);
      return " ";
    });
  };
  take(/(0\d{1,2}-\d{3,4}-\d{4})/g, (p) => `tel:${p}`);
  take(/20\d{2}\s*(?:-|\.|년)\s*(\d{1,2})\s*(?:-|\.|월)\s*(\d{1,2})일?/g, (m, d) => `date:${pad(m)}-${pad(d)}`);
  // "1월 6일부터 10일까지"처럼 뒤쪽 달을 생략한 범위
  take(/(\d{1,2})월\s*(\d{1,2})일?\s*(?:부터|~|-|에서)\s*(\d{1,2})일/g, (m, a, b) => [
    `date:${pad(m)}-${pad(a)}`,
    `date:${pad(m)}-${pad(b)}`,
  ]);
  take(/(\d{1,2})월\s*(\d{1,2})일/g, (m, d) => `date:${pad(m)}-${pad(d)}`);
  take(/(\d{1,2})월/g, (m) => `month:${pad(m)}`);
  take(/(\d+(?:\.\d+)?)\s*만\s*원/g, (n) => `won:${Number(n) * 10_000}`);
  take(/(\d+)\s*원/g, (n) => `won:${Number(n)}`);
  take(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g, (n) => `pct:${Number(n)}`);
  take(/(\d+)\s*점/g, (n) => `pt:${Number(n)}`);
  return facts;
}

export type Verdict = { ok: true } | { ok: false; unsupported: string[] };

/** 답에 나온 숫자가 모두 도구 결과나 학생이 한 말에 있는지 본다. */
export function verifyAnswer(answer: string, outcomes: ToolOutcome[], userText: string): Verdict {
  const allowed = new Set<string>();
  for (const source of [...outcomes.map((o) => JSON.stringify(o.content) + "\n" + o.verbatim), userText])
    for (const fact of extractFacts(source)) {
      allowed.add(fact);
      if (fact.startsWith("date:")) allowed.add("month:" + fact.slice(5, 7));
    }
  // 도구 결과에는 금액이 숫자 그대로 들어 있는 경우도 있다.
  for (const o of outcomes)
    for (const [, n] of JSON.stringify(o.content).matchAll(/"maxAmount":(\d+)/g)) allowed.add(`won:${n}`);
  const unsupported = [...extractFacts(answer)].filter((f) => !allowed.has(f));
  return unsupported.length ? { ok: false, unsupported } : { ok: true };
}

/** 확인이 필요한 결과인데 답에 그 말이 없으면 문장을 붙인다. */
export function keepStatus(answer: string, outcomes: ToolOutcome[]): string {
  const needs = outcomes.some((o) => o.needsCheck);
  return needs && !/확인|찾지 못했|공지되지|공개되지/.test(answer)
    ? "먼저 담당자 확인이 필요한 내용이에요. " + answer
    : answer;
}
