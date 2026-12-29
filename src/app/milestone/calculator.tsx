"use client";
import { CopyButton, Disclosure } from "@/components/ui";
import { questionById, rules } from "@/lib/data";
import type { MilestoneItem } from "@/lib/data";
import type { MilestoneScore, ProgramId } from "@/lib/engine/milestone";
import { phraseFor } from "@/lib/milestone-text";

export const keyOf = (p: ProgramId, item: string, option: string) => `${p}/${item}/${option}`;

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  // 시간이나 건수처럼 큰 값은 직접 적는 편이 빠르다.
  if (max > 10)
    return (
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={999}
        aria-label={label}
        value={value || ""}
        placeholder="0"
        onChange={(e) => onChange(Math.max(0, Math.min(999, Math.trunc(Number(e.target.value) || 0))))}
        className="border-line min-h-11 w-24 rounded-lg border bg-white px-3 text-right text-base tabular-nums"
      />
    );
  const btn = "border-line grid size-11 place-items-center rounded-lg border bg-white text-xl font-bold disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button type="button" className={btn} disabled={value === 0} onClick={() => onChange(value - 1)} aria-label="하나 빼기">
        −
      </button>
      <output className="w-8 text-center font-bold tabular-nums">{value}</output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label="하나 더하기">
        +
      </button>
    </div>
  );
}

type Props = { programId: ProgramId; score: MilestoneScore; counts: Record<string, number>; onChange: (key: string, n: number) => void };

export function Calculator({ programId, score, counts, onChange }: Props) {
  const program = rules.milestones[programId];
  const renderItem = (item: MilestoneItem) => {
    const s = score.items[item.id];
    const chosen = item.options.flatMap((o) => {
      const n = counts[keyOf(programId, item.id, o.id)] ?? 0;
      return n ? [{ name: o.name, n }] : [];
    });
    return (
      <li key={item.id} className="py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-bold">
            {item.name}
            {program.tierItems?.includes(item.id) && (
              <span className="bg-sea-soft text-sea ml-2 rounded px-1.5 py-0.5 text-xs whitespace-nowrap">등급 필수</span>
            )}
          </h3>
          <p className="shrink-0 tabular-nums">
            <strong className={s.score ? "" : "text-mute"}>{s.score}</strong>
            <span className="text-mute text-sm"> / {item.cap}점</span>
          </p>
        </div>
        {item.pickOne && item.options.length > 1 && <p className="text-mute text-sm">가장 높은 것 하나만 인정해요.</p>}
        <ul className="mt-2 space-y-2">
          {item.options.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3">
              <span className="text-[0.95rem]">
                {o.name} <span className="text-mute text-sm whitespace-nowrap">{o.points}점씩</span>
              </span>
              <Stepper
                label={`${item.name} ${o.name}`}
                value={counts[keyOf(programId, item.id, o.id)] ?? 0}
                max={o.max}
                onChange={(n) => onChange(keyOf(programId, item.id, o.id), n)}
              />
            </li>
          ))}
        </ul>
        {s.raw > s.score && <p className="text-carrot mt-2 text-sm font-bold">한도를 넘은 {s.raw - s.score}점은 빠져요.</p>}
        {chosen.length > 0 && (
          <Disclosure summary="증빙서류와 등록용 문구" className="bg-grain mt-3 rounded-xl px-4 text-sm">
            <p className="leading-relaxed">
              <strong>증빙</strong> {item.evidence}
            </p>
            {chosen.map((c) => {
              const text = phraseFor(item, c.name, c.n);
              return (
                <div key={c.name} className="border-line mt-3 rounded-lg border bg-white p-3">
                  <pre className="font-sans leading-relaxed whitespace-pre-wrap">{text}</pre>
                  <CopyButton text={text} label="문구 복사" className="btn btn-line btn-sm mt-2" />
                </div>
              );
            })}
          </Disclosure>
        )}
      </li>
    );
  };

  return (
    <>
      {program.areas.map((a) => {
        const question = score.questions.includes(a.openQuestion ?? "") && questionById.get(a.openQuestion!);
        return (
          <section key={a.id} aria-label={a.name}>
            <h2 className="flex items-baseline justify-between gap-3 text-xl font-extrabold">
              {a.name}
              <span className="text-base tabular-nums">
                {score.areas[a.id]} <span className="text-mute text-sm font-normal">/ {a.cap}점</span>
              </span>
            </h2>
            {question && (
              <p className="bg-danmuji-soft mt-2 rounded-xl p-3.5 text-sm leading-relaxed">
                <strong>확인 필요</strong> {question.why} 여기서는 {a.cap}점까지만 셌어요.
              </p>
            )}
            <ul className="divide-line border-line mt-2 divide-y border-y">{a.items.map(renderItem)}</ul>
          </section>
        );
      })}
      {program.bonus.length > 0 && (
        <section aria-label="가산점">
          <h2 className="text-xl font-extrabold">가산점</h2>
          <p className="text-mute text-sm">기본 점수와 따로 표시해요.</p>
          <ul className="divide-line border-line mt-2 divide-y border-y">{program.bonus.map(renderItem)}</ul>
        </section>
      )}
    </>
  );
}
