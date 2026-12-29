"use client";
import { Disclosure } from "@/components/ui";
import { questionById, rules } from "@/lib/data";
import { nextSteps, type Activity, type MilestoneScore, type NextStep, type ProgramId } from "@/lib/engine/milestone";
import { plainName } from "@/lib/milestone-text";

/** SW중심대학 장학금 S·A·B에 지원하려면 채워야 하는 필수 활동 */
export function TierPanel({ programId, score }: { programId: ProgramId; score: MilestoneScore }) {
  const program = rules.milestones[programId];
  if (!program.tierItems || !program.tierNeeds) return null;
  const items = program.areas.flatMap((a) => a.items);
  const done = score.tierCount ?? 0;
  const question = questionById.get(program.tierQuestion ?? "");
  return (
    <section aria-label="등급별 지원 조건" className="card">
      <h2 className="text-lg font-extrabold">등급별 지원 조건</h2>
      <p className="text-mute mt-1 text-sm">필수 활동 네 가지 가운데 몇 가지를 했는지로 지원할 수 있는 등급이 정해져요.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {program.tierItems.map((id) => {
          const ok = !score.tierMissing?.includes(id);
          return (
            <li key={id} className={`flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-[0.95rem] ${ok ? "bg-spinach-soft" : "bg-grain"}`}>
              <span className="font-bold">{items.find((i) => i.id === id)!.name}</span>
              <span className={`shrink-0 text-sm font-bold ${ok ? "text-spinach" : "text-mute"}`}>{ok ? "했어요" : "아직"}</span>
            </li>
          );
        })}
      </ul>
      <dl className="divide-line mt-4 divide-y">
        {program.tierNeeds.map((t) => (
          <div key={t.tier} className="flex items-baseline justify-between gap-3 py-2">
            <dt>
              <strong>장학금 {t.tier}</strong> <span className="text-mute text-sm">{t.needs}가지 이상</span>
            </dt>
            <dd className={done >= t.needs ? "text-spinach font-bold" : ""}>{done >= t.needs ? "필수 활동을 채웠어요" : `${t.needs - done}가지 더 필요해요`}</dd>
          </div>
        ))}
      </dl>
      {question && (
        <Disclosure summary={`확인할 것: ${question.title}`} className="bg-danmuji-soft mt-3 rounded-xl px-4 text-sm">
          <p className="leading-relaxed">{question.why} 여기서는 점수가 있는 응시만 셌어요.</p>
        </Disclosure>
      )}
    </section>
  );
}

const GROUPS: { id: NextStep["group"]; title: string }[] = [
  { id: "required", title: "등급에 필요한 활동" },
  { id: "started", title: "하던 활동 이어 가기" },
  { id: "new", title: "새로 시작하기" },
];

function StepRow({ step }: { step: NextStep }) {
  return (
    <li className="py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="font-bold">{step.item.name}</h4>
        {step.room > 0 && <p className="text-spinach shrink-0 text-sm font-bold tabular-nums">최대 {step.room}점 더</p>}
      </div>
      <p className="mt-1 text-[0.95rem]">
        {step.options.length
          ? step.options.map((o) => `${o.name} ${o.gain}점`).join(", ")
          : "영역 한도를 채워 점수는 더 오르지 않지만 등급 조건에는 필요해요."}
      </p>
      <p className="text-mute mt-0.5 text-sm">증빙: {step.item.evidence}</p>
    </li>
  );
}

/** 한도를 따져 점수가 실제로 오르는 활동만 보여 준다. */
export function NextSteps({ programId, activities }: { programId: ProgramId; activities: Activity[] }) {
  const steps = nextSteps(programId, activities);
  return (
    <section aria-label="점수를 더 올릴 수 있는 활동">
      <h2 className="text-xl font-extrabold">점수를 더 올릴 수 있는 활동</h2>
      <p className="text-mute text-sm">한도를 이미 채워 점수가 오르지 않는 활동은 뺐어요. 하나 더 했을 때 오르는 점수예요.</p>
      {steps.length === 0 && <p className="mt-3">기본 점수를 모두 채웠어요.</p>}
      {GROUPS.map((g) => {
        const list = steps.filter((s) => s.group === g.id);
        if (!list.length) return null;
        const rest = list.slice(4);
        return (
          <div key={g.id} className="mt-5">
            <h3 className="text-mute text-sm font-bold">{g.title}</h3>
            <ul className="divide-line border-line mt-1 divide-y border-y">
              {list.slice(0, 4).map((s) => (
                <StepRow key={s.item.id} step={s} />
              ))}
            </ul>
            {rest.length > 0 && (
              <Disclosure summary={`${plainName(rest[0].item.name)} 등 ${rest.length}개 더 보기`} className="text-sm">
                <ul className="divide-line divide-y text-base">
                  {rest.map((s) => (
                    <StepRow key={s.item.id} step={s} />
                  ))}
                </ul>
              </Disclosure>
            )}
          </div>
        );
      })}
    </section>
  );
}
