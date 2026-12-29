"use client";
import { useState, type FormEvent } from "react";
import { CopyButton, Disclosure } from "@/components/ui";
import { recordsStore } from "@/lib/client/store";
import { rules } from "@/lib/data";
import type { ProgramId } from "@/lib/engine/milestone";
import { inPeriod, RECORD_STAGES, type MilestoneRecord, type RecordStage } from "@/lib/engine/records";
import { formatMonth, phraseFor } from "@/lib/milestone-text";

const STAGE_LABEL: Record<RecordStage, string> = {
  plan: "할 예정",
  done: "활동함",
  ready: "증빙 준비됨",
  registered: "등록함",
  approved: "승인됨",
};

const addMonths = (month: string, n: number) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/** 두 해 전부터 인정 기간 끝까지 고를 수 있게 한다. */
function monthOptions(today: string, end?: string) {
  const last = [addMonths(today, 6), end ?? ""].sort()[1];
  const months: string[] = [];
  for (let m = addMonths(today, -24); m <= last; m = addMonths(m, 1)) months.push(m);
  return months.reverse();
}

const field = "border-line min-h-12 w-full rounded-lg border bg-white px-3 text-base";

export function RecordBook({ programId, today }: { programId: ProgramId; today: string }) {
  const program = rules.milestones[programId];
  const groups = [...program.areas, ...(program.bonus.length ? [{ id: "bonus", name: "가산점", items: program.bonus }] : [])];
  const items = groups.flatMap((g) => g.items);
  const all = recordsStore.use();
  const records = all.filter((r) => r.program === programId).sort((a, b) => b.month.localeCompare(a.month));

  const [itemId, setItem] = useState(items[0].id);
  const item = items.find((i) => i.id === itemId)!;
  const [optionId, setOption] = useState(item.options[0].id);
  const [count, setCount] = useState("1");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<RecordStage>("done");
  const [removed, setRemoved] = useState<MilestoneRecord | null>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.trunc(Number(count));
    if (!(n >= 1 && n <= 999)) return;
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    recordsStore.set([...all, { id, program: programId, item: itemId, option: optionId, count: n, month, title: title.trim(), stage }]);
    setTitle("");
    setCount("1");
    setRemoved(null);
  };
  const setStageOf = (id: string, next: RecordStage) => recordsStore.set(all.map((r) => (r.id === id ? { ...r, stage: next } : r)));
  const remove = (r: MilestoneRecord) => {
    recordsStore.set(all.filter((x) => x.id !== r.id));
    setRemoved(r);
  };
  const itemOf = (r: MilestoneRecord) => items.find((i) => i.id === r.item)!;
  const optionOf = (r: MilestoneRecord) => itemOf(r).options.find((o) => o.id === r.option)!;
  const textOf = (r: MilestoneRecord) => phraseFor(itemOf(r), optionOf(r).name, r.count, { month: r.month, title: r.title });
  const summaryText = records
    .map((r) => `${textOf(r)}\n증빙: ${itemOf(r).evidence}\n상태: ${STAGE_LABEL[r.stage]}${inPeriod(programId, r.month) ? "" : " (인정 기간 밖)"}`)
    .join("\n\n");

  return (
    <>
      <form onSubmit={add} className="card" aria-label="활동 기록하기">
        <h2 className="text-lg font-extrabold">활동 기록하기</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-bold">활동</span>
            <select
              className={field}
              value={itemId}
              onChange={(e) => {
                setItem(e.target.value);
                setOption(items.find((i) => i.id === e.target.value)!.options[0].id);
              }}
            >
              {groups.map((g) => (
                <optgroup key={g.id} label={g.name}>
                  {g.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">구분</span>
            <select className={field} value={optionId} onChange={(e) => setOption(e.target.value)}>
              {item.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.points}점씩)
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">횟수(건·시간·개월)</span>
            <input className={field} type="number" inputMode="numeric" min={1} max={999} step={1} required value={count} onChange={(e) => setCount(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">활동한 달</span>
            <select className={field} value={month} onChange={(e) => setMonth(e.target.value)}>
              {monthOptions(today, program.period?.[1]).map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m)}
                  {inPeriod(programId, m) ? "" : " (인정 기간 밖)"}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">진행 상태</span>
            <select className={field} value={stage} onChange={(e) => setStage(e.target.value as RecordStage)}>
              {RECORD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-bold">
              활동 이름 <span className="text-mute font-normal">(선택)</span>
            </span>
            <input className={field} type="text" maxLength={60} value={title} placeholder="예: 교내 AI 해커톤" onChange={(e) => setTitle(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="btn btn-dark mt-5 w-full sm:w-auto">
          기록 추가
        </button>
        <p className="text-mute mt-3 text-sm">기록은 이 브라우저에만 저장돼요. 이름이나 학번은 적지 마세요.</p>
      </form>

      <section aria-label="내 활동 기록">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">내 활동 기록 {records.length}개</h2>
          {records.length > 0 && <CopyButton text={summaryText} label="전체 복사" />}
        </div>
        <div aria-live="polite">
          {removed?.program === programId && (
            <p className="bg-grain mt-3 flex items-center justify-between gap-3 rounded-xl py-1.5 pr-1.5 pl-4 text-sm">
              기록을 지웠어요.
              <button
                type="button"
                className="btn btn-line btn-sm"
                onClick={() => {
                  recordsStore.set([...all, removed]);
                  setRemoved(null);
                }}
              >
                되돌리기
              </button>
            </p>
          )}
        </div>
        {records.length === 0 ? (
          <p className="text-mute mt-3 leading-relaxed">아직 기록이 없어요. 대회나 특강을 마칠 때마다 적어 두면 등록할 때 증빙을 다시 찾지 않아도 돼요.</p>
        ) : (
          <ul className="divide-line border-line mt-3 divide-y border-y">
            {records.map((r) => (
              <li key={r.id} className="py-4">
                <p className="text-mute text-sm">{formatMonth(r.month)}</p>
                <h3 className="font-bold">{r.title || itemOf(r).name}</h3>
                <p className="text-[0.95rem]">
                  {r.title && `${itemOf(r).name} · `}
                  {optionOf(r).name}, 횟수 {r.count}
                </p>
                {!inPeriod(programId, r.month) && <p className="text-carrot mt-1 text-sm font-bold">인정 기간 밖이라 점수에서 뺐어요.</p>}
                <div className="mt-3 flex items-center gap-2">
                  <select
                    aria-label={`${r.title || itemOf(r).name} 진행 상태`}
                    className="border-line min-h-11 rounded-lg border bg-white px-3 text-base"
                    value={r.stage}
                    onChange={(e) => setStageOf(r.id, e.target.value as RecordStage)}
                  >
                    {RECORD_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABEL[s]}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-line btn-sm" aria-label={`${r.title || itemOf(r).name} 기록 지우기`} onClick={() => remove(r)}>
                    지우기
                  </button>
                </div>
                <Disclosure summary="증빙서류와 등록용 문구" className="bg-grain mt-3 rounded-xl px-4 text-sm">
                  <p className="leading-relaxed">
                    <strong>증빙</strong> {itemOf(r).evidence}
                  </p>
                  <div className="border-line mt-3 rounded-lg border bg-white p-3">
                    <pre className="font-sans leading-relaxed whitespace-pre-wrap">{textOf(r)}</pre>
                    <CopyButton text={textOf(r)} label="문구 복사" className="btn btn-line btn-sm mt-2" />
                  </div>
                </Disclosure>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
