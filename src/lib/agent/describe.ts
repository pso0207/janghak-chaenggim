import { courseName, questionById, rules, scholarshipById, trackById } from "@/lib/data";
import type { CompletionResult, Status } from "@/lib/engine/completion";
import type { Judgement } from "@/lib/engine/strategy";

export const won = (n: number) => (n % 10_000 === 0 ? `${(n / 10_000).toLocaleString("ko-KR")}만 원` : `${n.toLocaleString("ko-KR")}원`);

export const STATUS_LABEL: Record<Status, string> = {
  ready: "신청 가능",
  check: "확인 필요",
  short: "조건 부족",
  not_target: "대상 아님",
  collecting: "적립 중",
};

const STAGE_LABEL = { basic: "초급형", intermediate: "중급형", advanced: "고급형" } as const;
export const modelName = (id: string) => rules.models.find((m) => m.id === id)?.name ?? id;
export const trackName = (id: string) => trackById.get(id)?.name ?? id;

/** 받침에 따라 이/가, 을/를을 고른다. */
export function josa(word: string, pair: "이/가" | "을/를" | "은/는" | "으로/로") {
  const last = word.replace(/[)\]"']+$/, "").at(-1) ?? "";
  const [withFinal, without] = pair.split("/");
  // 숫자는 읽는 소리로 바꿔 본다. 5를, 1을, 3을
  const spoken = /\d/.test(last) ? "영일이삼사오육칠팔구"[Number(last)] : last;
  const code = spoken.charCodeAt(0) - 0xac00;
  if (!(code >= 0 && code <= 11171)) return word + without;
  const final = code % 28;
  const useFinal = pair === "으로/로" ? final !== 0 && final !== 8 : final !== 0;
  return word + (useFinal ? withFinal : without);
}

/** 판정 이유를 학생이 읽을 문장으로 바꾼다. 화면과 에이전트가 같은 문장을 쓴다. */
export function explain(r: CompletionResult): string {
  const label = STAGE_LABEL[r.stage];
  if (r.reason === "no_level") return `신청할 수 있는 트랙에 ${label} 과정이 없어요.`;
  if (r.reason === "grade")
    return r.courseStatus === "ready"
      ? "과목 조건은 채웠지만 장학금은 3·4학년만 받을 수 있어요."
      : "이수 장학금은 3·4학년만 받을 수 있어요.";
  if (r.status === "ready") return `${trackName(r.track)} 트랙의 ${josa(modelName(r.model), "을/를")} 채웠어요.`;
  if (r.status === "check")
    return `${trackName(r.track)} 트랙의 ${josa(modelName(r.model), "을/를")} 채웠는데 확인할 규칙이 있어요.`;
  if (r.reason === "recentRatio" && r.stage === "basic") return "초급 과목을 들었지만 2026년 이후에 들은 과목만 인정돼요.";
  if (r.reason === "recentRatio") {
    const need = Math.ceil(r.ratio.total * rules.completion.recentRatio);
    return `과목 수는 채웠지만 2026년 이후 과목이 ${r.ratio.total}과목 중 ${r.ratio.recent}과목이에요. ${need}과목은 되어야 해요.`;
  }
  return `${trackName(r.track)} 트랙의 ${modelName(r.model)}까지 ${r.missingCount}과목 남았어요. 필요한 것: ${r.missing.join(", ")}.`;
}

const milestoneReason = (j: Judgement) =>
  ({
    grade: "4학년만 신청할 수 있어요.",
    needs_completion: "초급·중급·고급 가운데 하나라도 이수(예정)해야 해요.",
  })[j.milestoneBootcamp.reason as string] ?? "4학년이고 이수(예정) 조건을 채웠어요.";

/** 도구 결과로 모델에 넘기는 요약. 엔진 값에서 필요한 것만 추린다. */
export function summarize(j: Judgement) {
  const one = (r: CompletionResult, id?: "completion-intermediate" | "completion-advanced") => ({
    status: r.status,
    statusLabel: STATUS_LABEL[r.status],
    explanation: explain(r),
    maxAmount: id ? won(scholarshipById.get(id)!.maxAmount!) : "장학금 없음",
    readyTracks: r.readyTracks.map(trackName),
    checkTracks: r.checkTracks.map(trackName),
    questions: r.questions.map((q) => questionById.get(q)?.title),
    candidates: r.missingSlots.map((m) => ({ need: m.label, oneOf: m.candidates.map(courseName) })),
  });
  return {
    summary:
      j.maxNow > 0
        ? `지금 신청할 수 있는 장학금은 최대 ${won(j.maxNow)}이에요.`
        : "지금 조건으로 바로 신청할 수 있는 장학금은 없어요.",
    intermediate: one(j.intermediate, "completion-intermediate"),
    advanced: one(j.advanced, "completion-advanced"),
    basic: one(j.basic),
    milestoneBootcamp: {
      statusLabel: STATUS_LABEL[j.milestoneBootcamp.status],
      explanation: milestoneReason(j),
      maxAmount: won(scholarshipById.get("milestone-bootcamp")!.maxAmount!),
    },
    strategy: j.strategy.mustChoose
      ? "중급형과 고급형 조건을 모두 채웠어요. 이번 학기에는 하나만 신청할 수 있어요. 고급형을 먼저 받으면 중급형은 앞으로 받을 수 없어요."
      : null,
  };
}

export function verbatimJudgement(j: Judgement): string {
  const s = summarize(j);
  return [
    s.summary,
    `중급형은 ${s.intermediate.statusLabel}: ${s.intermediate.explanation}`,
    `고급형은 ${s.advanced.statusLabel}: ${s.advanced.explanation}`,
    `부트캠프 마일스톤은 ${s.milestoneBootcamp.statusLabel}: ${s.milestoneBootcamp.explanation}`,
    s.strategy,
  ]
    .filter(Boolean)
    .join("\n");
}
