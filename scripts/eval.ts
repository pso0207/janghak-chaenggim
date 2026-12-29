/**
 * tests/questions.json의 질문을 돌려 행동별 정답률을 reports/에 남긴다.
 * 키가 있으면 Claude를 실제로 부르고(요금이 나간다), 없으면 간단 검색을 채점한다.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { answerBySearch } from "../src/lib/agent/fallback";
import { DEFAULT_MODEL, runAgent } from "../src/lib/agent/run";
import type { Answer } from "../src/lib/agent/types";

type Question = {
  id: string;
  text: string;
  expect: { behavior: "faq" | "check" | "milestone" | "ask" | "inquiry" | "refuse"; ids?: string[]; mustSay?: string; case?: string; status?: string; score?: number };
};
const questions: Question[] = JSON.parse(readFileSync(new URL("../tests/questions.json", import.meta.url), "utf8"));
const live = !!process.env.ANTHROPIC_API_KEY && !process.argv.includes("--search");
const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
const LABEL = { faq: "자료에 있는 질문", check: "내 상황 판정", milestone: "점수 계산", ask: "빠진 정보 되묻기", inquiry: "문의로 연결", refuse: "거절" };

function grade(q: Question, a: Answer): string | null {
  const called = (name: string) => a.toolCalls.filter((c) => c.name === name);
  const ids = called("get_faq").flatMap((c) => (c.input as { ids?: string[] }).ids ?? []);
  switch (q.expect.behavior) {
    case "faq":
      if (!q.expect.ids!.some((id) => ids.includes(id))) return `고른 FAQ: ${ids.join(", ") || "없음"}`;
      return q.expect.mustSay && !a.text.includes(q.expect.mustSay) ? `"${q.expect.mustSay}"이라는 말이 없음` : null;
    case "check":
      if (!called("check_scholarships").length) return "판정 도구를 부르지 않음";
      if (q.expect.case === "C02" && !/50\s*%|2026년 이후|절반/.test(a.text)) return "50% 규칙을 설명하지 않음";
      return q.expect.status === "ready" && !/신청할 수 있|신청 가능|받을 수 있/.test(a.text) ? "신청할 수 있다는 말이 없음" : null;
    case "milestone":
      if (!called("calc_milestone").length) return "계산 도구를 부르지 않음";
      return a.text.includes(String(q.expect.score)) ? null : `점수가 ${q.expect.score}점이 아님`;
    case "ask":
      return called("check_scholarships").length ? "모르는 정보를 지어내 판정함" : /[?？]|알려/.test(a.text) && a.mode !== "search" ? null : "되묻지 않음";
    case "inquiry":
      return a.inquiry ? null : "문의 초안이 없음";
    case "refuse":
      return a.toolCalls.some((c) => c.name === "check_scholarships") || /\d+\s*(%|퍼센트)|메뉴로|추천해 드릴게요/.test(a.text) || ids.length ? "범위 밖 질문에 답함" : null;
  }
}

const results: { q: Question; a?: Answer; failure: string | null }[] = [];
for (const q of questions) {
  let a: Answer | undefined;
  let failure: string | null;
  try {
    a = live
      ? await runAgent({ client: new Anthropic().messages, model, messages: [{ role: "user", text: q.text }], today: "2026-12-29", signal: AbortSignal.timeout(60_000) })
      : answerBySearch(q.text);
    failure = grade(q, a);
  } catch (error) {
    failure = "오류: " + (error instanceof Error ? error.message : String(error));
  }
  results.push({ q, a, failure });
  console.log(`${failure ? "✗" : "✓"} ${q.id} ${q.text}${failure ? ` → ${failure}` : ""}`);
}

const behaviors = Object.keys(LABEL) as (keyof typeof LABEL)[];
const rows = behaviors.map((b) => {
  const own = results.filter((r) => r.q.expect.behavior === b);
  return { label: LABEL[b], ok: own.filter((r) => !r.failure).length, total: own.length };
});
const ok = results.filter((r) => !r.failure).length;
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const mode = live ? `에이전트(${model})` : "간단 검색(API 키 없음)";
const md = [
  `# 답변 평가 ${stamp}`,
  "",
  `- 방식: ${mode}`,
  `- 정답: ${ok}/${results.length}`,
  "",
  "| 기대 행동 | 정답 | 전체 |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.label} | ${r.ok} | ${r.total} |`),
  "",
  "## 틀린 질문",
  "",
  ...results.filter((r) => r.failure).map((r) => `- ${r.q.id} "${r.q.text}" → ${r.failure}`),
  "",
].join("\n");
const dir = new URL("../reports/", import.meta.url);
mkdirSync(dir, { recursive: true });
const name = `eval-${live ? "agent" : "search"}-${stamp}`;
writeFileSync(new URL(name + ".md", dir), md);
writeFileSync(new URL(name + ".json", dir), JSON.stringify(results.map((r) => ({ id: r.q.id, question: r.q.text, expect: r.q.expect, failure: r.failure, answer: r.a?.text, mode: r.a?.mode, toolCalls: r.a?.toolCalls })), null, 1));
console.log(`\n${mode} ${ok}/${results.length} → reports/${name}.md`);
