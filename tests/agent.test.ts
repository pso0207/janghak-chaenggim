import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import questions from "./questions.json";
import { answerBySearch, searchFaq } from "@/lib/agent/fallback";
import { maskPersonal } from "@/lib/agent/mask";
import { runAgent, type MessagesClient } from "@/lib/agent/run";
import { runTool, TOOLS } from "@/lib/agent/tools";
import { extractFacts, verifyAnswer } from "@/lib/agent/verify";

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };
/** 정해진 순서로 응답하는 가짜 Claude. 받은 요청을 함께 기록한다. */
function fakeClaude(script: Block[][]) {
  const requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client: MessagesClient = {
    async create(body) {
      requests.push(structuredClone(body));
      const content = script[requests.length - 1];
      return {
        content,
        stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn",
      } as unknown as Anthropic.Message;
    },
  };
  return { client, requests };
}
const text = (t: string): Block => ({ type: "text", text: t });
const call = (name: string, input: unknown): Block => ({ type: "tool_use", id: "t_" + name, name, input });
const ask = (t: string) => [{ role: "user" as const, text: t }];
const today = "2026-12-29";

describe("개인정보 가리기", () => {
  it("학번, 전화번호, 이메일을 가리고 사업단 대표 번호는 남긴다", () => {
    const r = maskPersonal("학번 202612345, 010-1234-5678, me@pusan.ac.kr / 문의 051-510-3526, 과목 2025-2");
    expect(r.text).toBe("학번 [학번], [전화번호], [이메일] / 문의 051-510-3526, 과목 2025-2");
    expect(r.masked).toBe(true);
  });
});

describe("숫자 대조", () => {
  it("표기가 달라도 같은 값으로 본다", () => {
    expect(extractFacts("50만 원")).toEqual(extractFacts("500,000원"));
    expect(extractFacts("2027년 1월 10일")).toEqual(extractFacts("2027-01-10"));
    expect(extractFacts("1월 6일부터 10일까지")).toEqual(new Set(["date:01-06", "date:01-10"]));
  });
  it("도구 결과에 없는 금액과 날짜를 잡아낸다", () => {
    const o = runTool("get_faq", { ids: ["amount-completion"] });
    expect(verifyAnswer("고급형은 최대 100만 원이에요.", [o], "")).toEqual({ ok: true });
    expect(verifyAnswer("고급형은 최대 150만 원이에요.", [o], "")).toEqual({ ok: false, unsupported: ["won:1500000"] });
    expect(verifyAnswer("12월 25일까지예요.", [o], "")).toMatchObject({ ok: false });
  });
});

describe("도구", () => {
  it("모두 strict이고 추가 속성을 막는다", () => {
    expect(TOOLS).toHaveLength(5);
    for (const t of TOOLS) expect(t).toMatchObject({ strict: true, input_schema: { additionalProperties: false } });
  });
  it("데이터에 없는 과목은 버리고 알려 준다", () => {
    const o = runTool("check_scholarships", {
      department: "cse",
      grade: 3,
      courses: [{ name: "NVIDIA 딥러닝 PBL", term: "2026-여름" }, { name: "없는과목", term: "2026-1" }],
    });
    expect(o.content).toMatchObject({ usedCourses: ["딥러닝 PBL 2026-여름"], rejectedCourses: ["없는과목 (2026-1)"] });
  });
  it("없는 FAQ id는 오류로 돌려준다", () => {
    expect(runTool("get_faq", { ids: ["nope"] })).toMatchObject({ isError: true });
  });
});

describe("에이전트 흐름", () => {
  it("도구 결과로 답하고 출처를 코드가 붙인다", async () => {
    const { client, requests } = fakeClaude([
      [call("get_faq", { ids: ["deadline-apply"] })],
      [text("중급형과 고급형은 12월 31일까지예요.")],
    ]);
    const a = await runAgent({ client, messages: ask("마감 언제예요 010-1111-2222"), today });
    expect(a).toMatchObject({ mode: "agent", status: "confirmed", text: "중급형과 고급형은 12월 31일까지예요." });
    expect(a.citations.map((c) => c.id)).toEqual(["notice-completion"]);
    expect(JSON.stringify(requests)).not.toContain("010-1111-2222");
    for (const key of ["temperature", "top_p", "top_k"]) expect(requests[0]).not.toHaveProperty(key);
    expect(requests[0].tool_choice).toEqual({ type: "auto" });
  });
  it("틀린 숫자는 한 번 고치게 한다", async () => {
    const { client, requests } = fakeClaude([
      [call("get_faq", { ids: ["amount-milestone"] })],
      [text("S등급은 70만 원이에요.")],
      [text("S등급은 50만 원이에요.")],
    ]);
    const a = await runAgent({ client, messages: ask("S등급 얼마예요"), today });
    expect(requests).toHaveLength(3);
    expect(a).toMatchObject({ mode: "agent", text: "S등급은 50만 원이에요." });
  });
  it("두 번 틀리면 FAQ 원문을 보여 준다", async () => {
    const { client } = fakeClaude([
      [call("get_faq", { ids: ["amount-milestone"] })],
      [text("S등급은 70만 원이에요.")],
      [text("S등급은 80만 원이에요.")],
    ]);
    const a = await runAgent({ client, messages: ask("S등급 얼마예요"), today });
    expect(a.mode).toBe("verbatim");
    expect(a.text).toContain("S등급 50만 원");
  });
  it("확인이 필요한 답에 그 말이 빠지면 붙인다", async () => {
    const { client } = fakeClaude([
      [call("get_faq", { ids: ["deadline-basic"] })],
      [text("초급형은 1월 10일에 맞춰 신청하세요.")],
    ]);
    const a = await runAgent({ client, messages: ask("초급형 마감"), today });
    expect(a.status).toBe("check");
    expect(a.text).toMatch(/확인이 필요/);
  });
  it("자료에 없으면 문의 초안을 붙인다", async () => {
    const { client } = fakeClaude([
      [call("draft_inquiry", { contact: "core", situation: "3학년", question: "다른 장려금과 함께 받을 수 있나요?" })],
      [text("공식 자료에서 찾지 못했어요. 아래 초안으로 물어보세요.")],
    ]);
    const a = await runAgent({ client, messages: ask("국장이랑 같이 받아요?"), today });
    expect(a.inquiry?.phone).toBe("051-510-3526");
    expect(a.inquiry?.body).toContain("다른 장려금과 함께 받을 수 있나요?");
  });
});

describe("간단 검색", () => {
  const faqQuestions = questions.filter((q) => q.expect.behavior === "faq");
  it("FAQ 질문의 80% 이상에서 맞는 답을 첫 번째로 찾는다", () => {
    const missed = faqQuestions.filter((q) => !q.expect.ids!.includes(searchFaq(q.text, 1)[0].faq.id));
    expect(missed.map((q) => q.text).length / faqQuestions.length, missed.map((q) => q.text).join("\n")).toBeLessThanOrEqual(0.2);
  });
  it("어떤 질문의 답을 가져왔는지 알려 준다", () => {
    const a = answerBySearch("3학년 1학기인데 마일스톤 돼요?");
    expect(a.matched).toBe("부트캠프 마일스톤은 4학년만 되나요?");
    expect(a.text).toMatch(/^4학년 재학생만/);
  });
  it("관계없는 질문에는 답을 지어내지 않는다", () => {
    expect(answerBySearch("오늘 점심 메뉴 추천해줘").status).toBe("unknown");
  });
});
