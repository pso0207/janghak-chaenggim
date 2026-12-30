import { TermHelp } from "@/components/term-help";
import { SourceLinks } from "@/components/ui";
import { modelName, trackName } from "@/lib/agent/describe";
import { questionById, rules } from "@/lib/data";
import { LEVEL_LABEL, trackProgress, type ModelProgress, type Profile } from "@/lib/engine/completion";

const STAGE = { basic: "초급형", intermediate: "중급형", advanced: "고급형" } as const;
const filled = (m: ModelProgress) => m.status === "ready" || m.status === "check";

const stateText = (m: ModelProgress) => {
  if (m.status === "ready") return "다 채웠어요";
  if (m.status === "check") return "채웠지만 확인 필요";
  if (m.reason === "recentRatio") return `${rules.completion.recentFromYear}년 이후 과목이 모자라요`;
  // 과목 수는 찼는데 PBL 과목이 없는 경우
  return m.done === m.total ? `${m.missing.join(", ")} 필요` : `${m.missingCount}과목 더 필요해요`;
};
const stateColor = (m: ModelProgress) => (m.status === "ready" ? "text-spinach" : m.status === "check" ? "text-nori" : m.reason === "recentRatio" ? "text-carrot" : "text-mute");

const composition = (modelId: string) => {
  const m = rules.models.find((x) => x.id === modelId)!;
  return m.slots.map((s) => `${LEVEL_LABEL[s.level]} ${s.count}`).join(" + ");
};

function Meter({ m }: { m: ModelProgress }) {
  return (
    <span className="border-nori flex h-4 w-full max-w-40 overflow-hidden rounded-full border-2" aria-hidden>
      {Array.from({ length: m.total }, (_, i) => (
        <span key={i} className={`border-nori/40 flex-1 border-r last:border-r-0 ${i < m.done ? "bg-danmuji" : "bg-white"}`} />
      ))}
    </span>
  );
}

/** 트랙마다 초급·중급·고급을 얼마나 채웠는지 보여 준다. 숫자는 모두 엔진이 계산한다. */
export function TrackProgress({ profile }: { profile: Profile }) {
  const tracks = trackProgress(profile);
  return (
    <section id="tracks" className="mt-11" aria-labelledby="tracks-title">
      <h2 id="tracks-title" className="text-xl font-extrabold">트랙별 이수 현황</h2>
      <p className="text-mute mt-1.5 mb-4 max-w-[38rem] text-sm leading-relaxed">
        신청할 수 있는 트랙마다 세 단계를 얼마나 채웠는지 보여 줘요. 지금 듣는 과목까지 넣어 계산했고 학년은 따지지 않았어요. 트랙을 누르면 모자란 과목이 나와요.
      </p>
      <TermHelp ids={["track", "stage", "model"]} summary="트랙과 단계가 뭐예요?" className="mb-4" />
      <ul className="grid items-start gap-3 lg:grid-cols-2">
        {tracks.map((t) => (
          <li key={t.track}>
            <details className="card group">
              <summary className="list-none [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-3">
                  <span>
                    <strong className="text-lg font-extrabold">{trackName(t.track)}</strong>
                    <span className="text-mute ml-2 text-sm">{t.taken ? `들은 과목 ${t.taken}개` : "들은 과목 없음"}</span>
                  </span>
                  <svg viewBox="0 0 12 12" className="size-3 shrink-0 transition-transform group-open:rotate-180" aria-hidden>
                    <path d="M1 4l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="mt-3 block space-y-3">
                  {t.stages.map(({ stage, models: [best] }) => (
                    <span key={stage} className="grid grid-cols-[3.2rem_1fr] items-center gap-x-3 text-sm">
                      <span className="font-bold">{STAGE[stage]}</span>
                      {best ? (
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Meter m={best} />
                          <span>
                            <span className="tabular-nums">{best.done}/{best.total}과목</span>
                            <span className={`ml-2 font-bold ${stateColor(best)}`}>{stateText(best)}</span>
                          </span>
                        </span>
                      ) : (
                        <span className="text-mute">이 트랙에는 없는 단계예요</span>
                      )}
                    </span>
                  ))}
                </span>
              </summary>
              <div className="border-line mt-4 space-y-5 border-t pt-4">
                {t.stages.filter((s) => s.models.length).map(({ stage, models }) => (
                  <div key={stage}>
                    <h3 className="font-bold">
                      {STAGE[stage]}
                      {models.length > 1 && <span className="text-mute ml-2 text-sm font-normal">{models.length}가지 중 하나만 채우면 돼요</span>}
                    </h3>
                    <ul className="mt-2 space-y-2.5 text-sm leading-relaxed">
                      {models.map((m, i) => (
                        <li key={m.model}>
                          <span className="font-bold">{modelName(m.model).replace(`${STAGE[stage]} `, "")}</span>
                          {i === 0 && models.length > 1 && !filled(m) && <span className="bg-grain ml-2 rounded px-1.5 py-0.5 text-xs font-bold">가장 가까워요</span>}
                          <span className="text-mute block">{composition(m.model)}</span>
                          <span className="block">
                            {m.done}/{m.total}과목 <strong className={stateColor(m)}>{stateText(m)}</strong>
                          </span>
                          {m.missing.length > 0 && m.done < m.total && <span className="block">더 필요한 것: {m.missing.join(", ")}</span>}
                          {filled(m) && m.questions.map((q) => <span key={q} className="block">확인할 것: {questionById.get(q)?.title}</span>)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
      <p className="text-mute mt-4 text-sm">과목 조건만 계산한 값이에요. 공식 이수 여부는 사업단 기록을 따라요.</p>
      <SourceLinks ids={["notice-completion", "guide-basic", "guide-intermediate", "guide-advanced"]} className="mt-2" />
    </section>
  );
}
