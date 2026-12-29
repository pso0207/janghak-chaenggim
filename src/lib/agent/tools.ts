import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { courseById, faqById, findCourseId, questionById, rules, scholarshipById } from "@/lib/data";
import type { Faq } from "@/lib/data";
import type { TakenCourse } from "@/lib/engine/completion";
import { scoreMilestone } from "@/lib/engine/milestone";
import { judge } from "@/lib/engine/strategy";
import { summarize, verbatimJudgement } from "./describe";
import type { AnswerStatus, Inquiry, ToolOutcome } from "./types";

type Schema = Anthropic.Tool["input_schema"];
const object = (properties: Record<string, unknown>): Schema => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

export const TOOLS: Anthropic.Tool[] = [
  {
    name: "check_scholarships",
    description:
      "학생의 학과, 학년, 과목별 수강 시기로 이수 장학금과 마일스톤 대상 여부를 판정한다. 학생이 자기 상황에서 받을 수 있는지, 무엇이 부족한지 물을 때 쓴다. 학과, 학년, 수강 시기 중 모르는 것이 있으면 호출하지 말고 먼저 묻는다.",
    strict: true,
    input_schema: object({
      department: {
        type: "string",
        enum: ["cse", "ie", "ds", "other"],
        description: "cse=정보컴퓨터공학부·인공지능전공, ie=산업공학과, ds=데이터사이언스전공, other=그 밖의 학과",
      },
      grade: { type: "integer", enum: [1, 2, 3, 4] },
      courses: {
        type: "array",
        items: object({
          name: { type: "string", description: "과목 목록에 있는 과목명 그대로" },
          term: { type: "string", description: "예: 2025-2, 2026-1, 2026-여름, 2026-겨울" },
        }),
      },
    }),
  },
  {
    name: "get_faq",
    description:
      "질문 목록에서 고른 FAQ의 확인된 답, 상태, 근거를 가져온다. 규칙, 금액, 마감, 서류, 중복 수혜를 물을 때 쓴다. 알맞은 id가 없으면 호출하지 않는다.",
    strict: true,
    input_schema: object({ ids: { type: "array", items: { type: "string" }, description: "FAQ id 1~3개" } }),
  },
  {
    name: "get_checklist",
    description: "장학금별 제출서류, 신청 기간, 서류 보완 기간, 신청 주소를 가져온다.",
    strict: true,
    input_schema: object({
      scholarshipId: {
        type: "string",
        enum: ["completion-intermediate", "completion-advanced", "milestone-bootcamp", "milestone-sw"],
      },
    }),
  },
  {
    name: "calc_milestone",
    description:
      "마일스톤 활동과 횟수로 점수를 계산한다. 부트캠프와 SW중심대학은 따로 계산한다. item과 option은 활동 목록의 id를 쓴다.",
    strict: true,
    input_schema: object({
      program: { type: "string", enum: ["bootcamp", "sw"] },
      activities: {
        type: "array",
        items: object({ item: { type: "string" }, option: { type: "string" }, count: { type: "integer" } }),
      },
    }),
  },
  {
    name: "draft_inquiry",
    description:
      "공식 자료로 답할 수 없거나 확인이 필요한 결과일 때 담당자에게 보낼 문의 초안을 만든다. 이름과 학번은 넣지 않고 빈칸으로 둔다.",
    strict: true,
    input_schema: object({
      contact: { type: "string", enum: ["core", "industrial", "convergence", "milestone-bootcamp", "system"] },
      situation: { type: "string", description: "학생 상황 한두 문장. 이름과 학번은 쓰지 않는다." },
      question: { type: "string", description: "담당자에게 물을 질문 한 문장" },
    }),
  },
];

export function buildInquiry(contactId: string, situation: string, question: string): Inquiry {
  const c = rules.contacts[contactId] ?? rules.contacts.system;
  const body = [
    "안녕하세요. 부트캠프 장학금 관련해서 여쭤볼 것이 있어 연락드립니다.",
    "",
    "- 이름: (직접 적어 주세요)",
    "- 학번: (직접 적어 주세요)",
    ...(situation.trim() ? [`- 상황: ${situation.trim()}`] : []),
    "",
    question.trim(),
    "",
    "공지와 신청 화면을 찾아봤지만 답을 찾지 못해 문의드립니다. 감사합니다.",
  ].join("\n");
  return { contact: contactId, label: c.label, phone: c.phone, email: c.email, body };
}

const FAQ_STATUS: Record<Faq["status"], AnswerStatus> = { confirmed: "confirmed", partial: "check", unknown: "unknown" };
const worst = (list: AnswerStatus[]): AnswerStatus =>
  list.includes("unknown") ? "unknown" : list.includes("check") ? "check" : "confirmed";

export function faqOutcome(items: Faq[], rejected: string[] = []): ToolOutcome {
  const status = worst(items.map((f) => FAQ_STATUS[f.status]));
  const unknown = items.find((f) => f.status === "unknown");
  return {
    content: {
      items: items.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        status: f.status,
        openQuestions: f.openQuestions.map((id) => questionById.get(id)?.why),
      })),
      ...(rejected.length ? { rejectedIds: rejected, note: "목록에 없는 id라서 버렸다." } : {}),
    },
    sources: [...new Set(items.flatMap((f) => f.sources))],
    needsCheck: status !== "confirmed",
    verbatim: items.map((f) => f.answer).join("\n"),
    status,
    link: items.find((f) => f.link)?.link,
    ...(unknown
      ? {
          inquiry: buildInquiry(
            unknown.contact,
            "",
            questionById.get(unknown.openQuestions[0] ?? "")?.ask ?? unknown.question,
          ),
        }
      : {}),
  };
}

const failure = (message: string): ToolOutcome => ({
  content: { error: message },
  isError: true,
  sources: [],
  needsCheck: false,
  verbatim: "",
  status: "info",
});

const TERM = /^20\d{2}-(1|2|여름|겨울)$/;
const CheckInput = z.object({
  department: z.enum(["cse", "ie", "ds", "other"]),
  grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  courses: z.array(z.object({ name: z.string(), term: z.string() })).max(60),
});
const FaqInput = z.object({ ids: z.array(z.string()) });
const ChecklistInput = z.object({
  scholarshipId: z.enum(["completion-intermediate", "completion-advanced", "milestone-bootcamp", "milestone-sw"]),
});
const MilestoneInput = z.object({
  program: z.enum(["bootcamp", "sw"]),
  activities: z.array(z.object({ item: z.string(), option: z.string(), count: z.number().int().min(0).max(1000) })),
});
const InquiryInput = z.object({ contact: z.string(), situation: z.string(), question: z.string() });

/** 모델이 고른 도구를 실행한다. 데이터에 없는 이름은 버리고 무엇이 틀렸는지 알려 준다. */
export function runTool(name: string, input: unknown): ToolOutcome {
  switch (name) {
    case "check_scholarships": {
      const p = CheckInput.safeParse(input);
      if (!p.success) return failure("입력 형식이 맞지 않는다. 학과, 학년, 과목과 수강 시기를 다시 확인한다.");
      const courses: TakenCourse[] = [];
      const rejected: string[] = [];
      for (const c of p.data.courses) {
        const id = findCourseId(c.name);
        if (id && TERM.test(c.term)) {
          if (!courses.some((x) => x.courseId === id)) courses.push({ courseId: id, term: c.term });
        } else rejected.push(`${c.name} (${c.term})`);
      }
      const j = judge({ department: p.data.department, grade: p.data.grade, courses });
      const needsCheck = [j.intermediate, j.advanced].some((r) => r.status === "check") || rejected.length > 0;
      return {
        content: {
          ...summarize(j),
          usedCourses: courses.map((c) => `${courseById.get(c.courseId)!.name} ${c.term}`),
          ...(rejected.length
            ? { rejectedCourses: rejected, note: "과목 목록에 없는 이름이거나 수강 시기 형식이 달라 판정에서 뺐다. 학생에게 알린다." }
            : {}),
        },
        sources: ["notice-completion", "guide-intermediate", "guide-advanced"],
        needsCheck,
        verbatim:
          verbatimJudgement(j) + (rejected.length ? `\n판정에서 뺀 과목이 있어 확인이 필요해요: ${rejected.join(", ")}` : ""),
        status: needsCheck ? "check" : "confirmed",
        link: "/check",
      };
    }
    case "get_faq": {
      const p = FaqInput.safeParse(input);
      if (!p.success) return failure("ids 배열이 필요하다.");
      const found = p.data.ids.slice(0, 3).flatMap((id) => faqById.get(id) ?? []);
      const rejected = p.data.ids.filter((id) => !faqById.has(id));
      return found.length ? faqOutcome(found, rejected) : failure(`목록에 없는 FAQ id: ${rejected.join(", ") || "없음"}`);
    }
    case "get_checklist": {
      const p = ChecklistInput.safeParse(input);
      if (!p.success) return failure("없는 장학금 id다.");
      const s = scholarshipById.get(p.data.scholarshipId)!;
      const open = p.data.scholarshipId === "milestone-sw";
      const conflict = !!s.supplementUntil;
      const lines = [
        `${s.name}`,
        s.applyUntil ? `신청 마감: ${s.applyUntil}` : "신청 시기는 아직 공지되지 않아 확인이 필요해요.",
        `신청할 때 낼 것: ${s.applyDocs.join(", ")}`,
        ...(s.supplementUntil
          ? [
              `서류 보완: ${s.supplementFrom} ~ ${s.supplementUntil}`,
              `보완 때 낼 것: ${s.supplementDocs.join(", ")}`,
              "신청 화면에는 성적확정일부터 3일 이내라고 적혀 있어 마감 날짜는 확인이 필요해요.",
            ]
          : []),
      ];
      return {
        content: { ...s, note: lines.join(" / ") },
        sources: s.sources,
        needsCheck: open || conflict,
        verbatim: lines.join("\n"),
        status: open || conflict ? "check" : "confirmed",
        link: "/checklist",
      };
    }
    case "calc_milestone": {
      const p = MilestoneInput.safeParse(input);
      if (!p.success) return failure("활동 형식이 맞지 않는다.");
      const program = rules.milestones[p.data.program];
      const items = [...program.areas.flatMap((a) => a.items), ...program.bonus];
      const ok = p.data.activities.filter((a) =>
        items.some((i) => i.id === a.item && i.options.some((o) => o.id === a.option)),
      );
      const rejected = p.data.activities.filter((a) => !ok.includes(a)).map((a) => `${a.item}/${a.option}`);
      if (!ok.length) return failure(`활동 목록에 없는 id: ${rejected.join(", ") || "없음"}`);
      const r = scoreMilestone(p.data.program, ok);
      const lines = [
        `${program.name} 기본 점수는 ${r.base}점이에요.`,
        ...(r.bonus ? [`가산점은 ${r.bonus}점이에요.`] : []),
        ...(r.lostByCap ? [`한도 때문에 빠진 점수는 ${r.lostByCap}점이에요.`] : []),
        ...(r.questions.length ? ["취·창업 준비 역량 한도는 확인이 필요해요."] : []),
        ...(p.data.program === "sw"
          ? [r.maxTier ? `필수 활동을 ${r.tierCount}가지 해서 ${r.maxTier}까지 지원할 수 있어요.` : "필수 활동 네 가지 중 두 가지 이상을 해야 지원할 수 있어요.",
            ...(r.tierMissing?.length ? [`아직 하지 않은 필수 활동: ${r.tierMissing.map((id) => items.find((i) => i.id === id)!.name).join(", ")}`] : [])]
          : []),
      ];
      return {
        content: {
          summary: lines.join(" "),
          base: r.base,
          bonus: r.bonus,
          lostByCap: r.lostByCap,
          areas: program.areas.map((a) => ({ name: a.name, score: r.areas[a.id], cap: a.cap })),
          ...(rejected.length ? { rejectedActivities: rejected } : {}),
        },
        sources: [program.source],
        needsCheck: r.questions.length > 0,
        verbatim: lines.join("\n"),
        status: r.questions.length ? "check" : "confirmed",
        link: "/milestone",
      };
    }
    case "draft_inquiry": {
      const p = InquiryInput.safeParse(input);
      if (!p.success) return failure("문의처, 상황, 질문이 필요하다.");
      const contact = p.data.contact in rules.contacts ? p.data.contact : "system";
      const inquiry = buildInquiry(contact, p.data.situation, p.data.question);
      return {
        content: { ok: true, contact: inquiry.label, phone: inquiry.phone, email: inquiry.email, note: "초안은 화면에 따로 보인다. 본문을 답에 옮겨 쓰지 않는다." },
        sources: [],
        needsCheck: false,
        verbatim: `공식 자료에서 찾지 못했어요. 아래 초안으로 ${inquiry.label} 담당자에게 물어보세요.`,
        inquiry,
        status: "unknown",
      };
    }
    default:
      return failure(`없는 도구: ${name}`);
  }
}
