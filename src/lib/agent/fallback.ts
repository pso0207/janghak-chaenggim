import { faq, faqById } from "@/lib/data";
import type { Faq } from "@/lib/data";
import { buildInquiry, faqOutcome } from "./tools";
import { toCitations } from "./citations";
import type { Answer } from "./types";

const clean = (s: string) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
const SYNONYMS: [RegExp, string][] = [
  [/피비엘/g, "pbl"],
  [/부캠/g, "부트캠프"],
  [/정컴/g, "정보컴퓨터공학부"],
  [/국장(?!학)/g, "국가장학금"],
  [/작년|재작년/g, "2025년 작년"],
  [/세\s*과목/g, "3과목"],
  [/얼마(임|줘|예|나)?/g, "얼마 금액"],
  [/며칠|언제/g, "언제 마감 기간"],
];
const expand = (s: string) => SYNONYMS.reduce((t, [re, to]) => t.replace(re, to), s);

function bigrams(s: string): Set<string> {
  const t = clean(s);
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
  return out;
}

const docs = faq.map((f) => ({ f, texts: [f.question, ...f.aliases].map(bigrams) }));
// 여러 FAQ에 두루 나오는 글자 조각은 덜 중요하게 본다.
const frequency = new Map<string, number>();
for (const d of docs) for (const g of new Set(d.texts.flatMap((t) => [...t]))) frequency.set(g, (frequency.get(g) ?? 0) + 1);
const weight = (g: string) => Math.log(1 + docs.length / (frequency.get(g) ?? docs.length));

export function searchFaq(query: string, limit = 3): { faq: Faq; score: number }[] {
  const q = bigrams(expand(query));
  const total = [...q].reduce((n, g) => n + (frequency.has(g) ? weight(g) : 0.5), 0) || 1;
  return docs
    .map(({ f, texts }) => {
      const all = new Set(texts.flatMap((t) => [...t]));
      const covered = [...q].filter((g) => all.has(g)).reduce((n, g) => n + weight(g), 0) / total;
      const closest = Math.max(
        ...texts.map((t) => {
          const hit = [...t].filter((g) => q.has(g)).reduce((n, g) => n + weight(g), 0);
          const size = [...t].reduce((n, g) => n + weight(g), 0) || 1;
          return hit / size;
        }),
      );
      return { faq: f, score: covered * 0.6 + closest * 0.4 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const MIN_SCORE = 0.3;

/** API 키가 없거나 오류가 났을 때 쓰는 간단 검색. 답은 FAQ 원문 그대로다. */
export function answerBySearch(query: string): Answer {
  const guide = (text: string, link?: string): Answer => ({ text, status: "info", citations: [], mode: "search", toolCalls: [], link });
  if (/확률|가능성/.test(query)) return guide("합격 가능성은 알려 줄 수 없어요. 선발 기준 점수와 경쟁 상황이 공개되지 않았어요.");
  // 학년과 수강 시기를 함께 적었으면 규칙이 아니라 자기 상황을 물은 것이다.
  if (/[1-4]\s*학년/.test(query) && /20\d{2}\s*-\s*(1|2|여름|겨울)/.test(query))
    return guide("들은 과목으로 따져 봐야 하는 질문이에요. 내 장학금 확인에서 학과와 과목을 고르면 바로 결과가 나와요.", "/check");
  const [top] = searchFaq(query, 1);
  if (!top || top.score < MIN_SCORE) {
    return {
      text: "비슷한 질문을 찾지 못했어요. 다른 말로 다시 묻거나 아래 자주 묻는 질문을 골라 보세요.",
      status: "unknown",
      citations: [],
      inquiry: buildInquiry("system", "", query),
      mode: "search",
      toolCalls: [],
    };
  }
  // "네"나 "안 돼요"로 시작하는 답이 있어서 어떤 질문의 답인지 함께 보여 준다.
  return { ...fromFaq(top.faq, "search"), matched: top.faq.question };
}

function fromFaq(item: Faq, mode: "search" | "faq"): Answer {
  const o = faqOutcome([item]);
  return {
    text: o.verbatim,
    status: o.status,
    citations: toCitations(o.sources),
    inquiry: o.inquiry,
    link: o.link,
    mode,
    toolCalls: [{ name: "get_faq", input: { ids: [item.id] } }],
  };
}

/** 자주 묻는 질문 버튼. AI를 거치지 않고 원문을 바로 보여 준다. */
export const answerFromFaq = (id: string) => fromFaq(faqById.get(id)!, "faq");
