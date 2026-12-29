import Anthropic from "@anthropic-ai/sdk";
import { courseName, departmentById } from "@/lib/data";
import type { Profile } from "@/lib/engine/completion";
import { toCitations } from "./citations";
import { maskPersonal } from "./mask";
import { SYSTEM_PROMPT } from "./prompt";
import { runTool, TOOLS } from "./tools";
import type { Answer, AnswerStatus, ChatMessage, ToolOutcome } from "./types";
import { keepStatus, verifyAnswer } from "./verify";

export const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_TURNS = 5;

/** 시험에서 가짜 응답을 넣을 수 있게 필요한 메서드만 받는다. */
export type MessagesClient = {
  create(
    body: Anthropic.MessageCreateParamsNonStreaming,
    options?: { signal?: AbortSignal; maxRetries?: number },
  ): Promise<Anthropic.Message>;
};

export type RunOptions = {
  client: MessagesClient;
  messages: ChatMessage[];
  profile?: Profile | null;
  today: string;
  model?: string;
  signal?: AbortSignal;
};

/** 모델이 답을 만들지 못했을 때. 호출한 쪽에서 간단 검색으로 넘긴다. */
export class AgentUnavailable extends Error {}

function contextBlock(today: string, profile?: Profile | null) {
  const lines = [`오늘 날짜: ${today}`];
  if (profile) {
    const d = departmentById.get(profile.department)!;
    const courses = profile.courses.map((c) => `${courseName(c.courseId)} (${c.term})`).join(", ") || "없음";
    lines.push(`학생이 앱에 입력한 상황: 학과 ${d.id}(${d.name}), ${profile.grade}학년, 들은 과목 ${courses}`);
    lines.push("학생이 '제 상황'이라고 하면 이 값으로 check_scholarships를 부른다.");
  }
  return lines.join("\n");
}

const textOf = (m: Anthropic.Message) =>
  m.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .replace(/\*\*/g, "")
    .trim();

function overallStatus(outcomes: ToolOutcome[]): AnswerStatus {
  const used = outcomes.filter((o) => !o.isError);
  if (!used.length) return "info";
  if (used.some((o) => o.status === "unknown")) return "unknown";
  return used.some((o) => o.status === "check") ? "check" : "confirmed";
}

export async function runAgent(options: RunOptions): Promise<Answer> {
  const history = options.messages.slice(-8).map((m) => ({ ...m, text: maskPersonal(m.text).text }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history.at(-1)!.role !== "user") throw new AgentUnavailable("질문이 없다");

  const messages: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role, content: m.text }));
  // 날짜와 학생 상황은 바뀌는 값이라 시스템 프롬프트가 아니라 마지막 질문에 붙인다.
  messages[messages.length - 1] = {
    role: "user",
    content: `<상황>\n${contextBlock(options.today, options.profile)}\n</상황>\n\n${history.at(-1)!.text}`,
  };

  const userText = [contextBlock(options.today, options.profile), ...history.filter((m) => m.role === "user").map((m) => m.text)].join("\n");
  const outcomes: ToolOutcome[] = [];
  const toolCalls: Answer["toolCalls"] = [];
  let retried = false;

  const finish = (text: string, mode: Answer["mode"]): Answer => {
    const good = outcomes.filter((o) => !o.isError);
    return {
      text,
      mode,
      toolCalls,
      status: overallStatus(outcomes),
      citations: toCitations(good.flatMap((o) => o.sources)),
      inquiry: good.findLast((o) => o.inquiry)?.inquiry,
      link: good.findLast((o) => o.link)?.link,
    };
  };

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await options.client.create(
      {
        model: options.model || DEFAULT_MODEL,
        max_tokens: 4000,
        output_config: { effort: "low" },
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        tools: TOOLS,
        tool_choice: { type: "auto" },
        messages,
      },
      { signal: options.signal, maxRetries: 1 },
    );

    if (response.stop_reason === "tool_use") {
      // thinking 블록까지 그대로 돌려줘야 다음 요청이 거절되지 않는다.
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: response.content
          .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
          .map((call) => {
            const outcome = runTool(call.name, call.input);
            outcomes.push(outcome);
            toolCalls.push({ name: call.name, input: call.input });
            return {
              type: "tool_result" as const,
              tool_use_id: call.id,
              content: JSON.stringify(outcome.content),
              is_error: outcome.isError ?? false,
            };
          }),
      });
      continue;
    }

    if (response.stop_reason !== "end_turn") throw new AgentUnavailable(`stop_reason: ${response.stop_reason}`);
    const text = textOf(response);
    if (!text) throw new AgentUnavailable("빈 답");

    const verdict = verifyAnswer(text, outcomes, userText);
    if (verdict.ok) return finish(keepStatus(text, outcomes), "agent");

    if (!retried) {
      retried = true;
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: `방금 답에 도구 결과에 없는 숫자가 있다: ${verdict.unsupported.join(", ")}. 도구 결과에 있는 숫자만 써서 학생에게 할 답만 다시 쓴다. 필요하면 도구를 부른다.`,
      });
      continue;
    }
    const verbatim = outcomes
      .filter((o) => !o.isError && o.verbatim)
      .map((o) => o.verbatim)
      .join("\n\n");
    if (verbatim) return finish(verbatim, "verbatim");
    throw new AgentUnavailable("근거 없는 숫자");
  }
  throw new AgentUnavailable("도구 호출이 너무 많다");
}
