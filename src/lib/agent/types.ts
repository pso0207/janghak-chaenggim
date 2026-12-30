import type { CompletionResult, Profile } from "@/lib/engine/completion";

export type ChatMessage = { role: "user" | "assistant"; text: string };
export type AnswerStatus = "confirmed" | "check" | "unknown" | "info";

export type Citation = { id: string; title: string; url: string; checkedOn: string };
export type Inquiry = { contact: string; label: string; phone: string; email: string | null; body: string };

export type Answer = {
  text: string;
  status: AnswerStatus;
  citations: Citation[];
  inquiry?: Inquiry;
  link?: string;
  /** 간단 검색이 답을 가져온 FAQ 질문 */
  matched?: string;
  /**
   * agent: Claude가 쓴 답, verbatim: 검사를 통과하지 못해 원문을 그대로 보여 준 답,
   * search: 간단 검색, faq: 자주 묻는 질문 버튼을 눌러 원문을 그대로 보여 준 답
   */
  mode: "agent" | "verbatim" | "search" | "faq";
  toolCalls: { name: string; input: unknown }[];
};

export type ToolOutcome = {
  /** Claude에게 돌려주는 내용 */
  content: unknown;
  isError?: boolean;
  sources: string[];
  needsCheck: boolean;
  /** 모델의 답이 검사를 통과하지 못했을 때 그대로 보여 줄 문장 */
  verbatim: string;
  inquiry?: Inquiry;
  link?: string;
  status: AnswerStatus;
};

export type ChatRequest = { messages: ChatMessage[]; profile?: Profile | null; today?: string };
export type { CompletionResult };
