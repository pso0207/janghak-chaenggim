"use client";
import { useState, useSyncExternalStore } from "react";
import { TermHelp } from "@/components/term-help";
import { PageTitle, SourceLinks } from "@/components/ui";
import { countsStore, recordsStore, useToday } from "@/lib/client/store";
import { rules } from "@/lib/data";
import { milestoneOpen } from "@/lib/engine/deadlines";
import { overlapNotes, scoreMilestone, type Activity, type ProgramId } from "@/lib/engine/milestone";
import { summarizeRecords, toActivities } from "@/lib/engine/records";
import { Calculator, keyOf } from "./calculator";
import { NextSteps, TierPanel } from "./plan-panels";
import { RecordBook } from "./record-book";

/** 공식 페이지와 같은 이름을 써서 /milestone#sw-milestone으로 바로 열 수 있게 한다. */
const HASH: Record<ProgramId, string> = { bootcamp: "#bootcamp-milestone", sw: "#sw-milestone" };
const onHash = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};
const useProgram = () =>
  useSyncExternalStore<ProgramId>(
    onHash,
    () => (window.location.hash === HASH.sw ? "sw" : "bootcamp"),
    () => "bootcamp",
  );
const selectProgram = (id: ProgramId) => {
  window.history.replaceState(null, "", HASH[id]);
  window.dispatchEvent(new Event("hashchange"));
};

type Mode = "calc" | "records";
const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "calc", label: "점수 계산", hint: "한 활동의 개수를 + 단추로 넣으면 점수가 바로 나와요." },
  { id: "records", label: "활동 기록장", hint: "활동을 하나씩 적어 두고 예정, 등록, 승인까지 챙겨요. 이 브라우저에만 저장돼요." },
];

export function MilestoneView() {
  const programId = useProgram();
  const [mode, setMode] = useState<Mode>("calc");
  const counts = countsStore.use();
  const records = recordsStore.use();
  const { today } = useToday();
  const program = rules.milestones[programId];

  const setCount = (key: string, n: number) => {
    const next = { ...counts };
    if (n > 0) next[key] = n;
    else delete next[key];
    countsStore.set(next);
  };
  const counted: Activity[] = [...program.areas.flatMap((a) => a.items), ...program.bonus].flatMap((i) =>
    i.options.map((o) => ({ item: i.id, option: o.id, count: counts[keyOf(programId, i.id, o.id)] ?? 0 })),
  );
  const summary = summarizeRecords(programId, records);
  const isRecords = mode === "records";
  // 기록장에서는 계획만 세운 활동을 점수로 치지 않는다.
  const score = isRecords ? summary.done : scoreMilestone(programId, counted);
  const activities = isRecords ? toActivities(programId, records) : counted;
  const overlaps = overlapNotes(programId, activities);

  const rows: [string, string | number][] = [
    ...(program.bonus.length ? [["가산점(별도)", score.bonus] as [string, number]] : []),
    ...(isRecords
      ? ([
          ["승인된 점수", summary.approved.base],
          ["등록한 것까지", summary.registered.base],
          ["계획까지 하면", summary.all.base],
        ] as [string, number][])
      : [["한도로 빠진 점수", score.lostByCap] as [string, number]]),
  ];

  return (
    <>
      <PageTitle title="마일스톤">
        공모전, 자격증, 인턴십 같은 활동이 몇 점인지 계산해요. 부트캠프와 SW중심대학은 따로 운영해서 점수를 합치거나 한 활동을 양쪽에 쌓을 수 없어요.
      </PageTitle>
      <div role="group" aria-label="마일스톤 종류" className="border-line flex border-b">
        {(["bootcamp", "sw"] as ProgramId[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={programId === id}
            onClick={() => selectProgram(id)}
            className={`min-h-12 flex-1 border-b-[3px] px-3 font-bold sm:flex-none sm:px-6 ${programId === id ? "border-nori" : "text-mute border-transparent"}`}
          >
            {id === "bootcamp" ? "부트캠프" : "SW중심대학"}
          </button>
        ))}
      </div>
      <p className="text-mute mt-4 text-sm leading-relaxed">
        {programId === "bootcamp"
          ? `이수했거나 이수할 예정인 4학년이 대상이에요. ${today && !milestoneOpen(today) ? "이번 신청은 끝났어요." : "12월 31일까지 실적과 증빙을 등록해요."} 언제 한 활동까지 인정하는지는 아직 공지되지 않았어요. ${program.evidenceNote}`
          : "정보컴퓨터공학부와 데이터사이언스전공이 대상이고 복수전공 학생도 기준을 채우면 신청할 수 있어요. 2026년 9월부터 2027년 8월까지 한 활동을 봐요. 신청 시기와 금액은 아직 공지되지 않았어요."}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="보기" className="bg-grain inline-flex rounded-xl p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`min-h-11 rounded-lg px-4 font-bold ${mode === m.id ? "bg-white shadow-sm" : "text-mute"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <a className="btn btn-line btn-sm" href={program.registerUrl} target="_blank" rel="noreferrer">
          공식 등록 페이지 열기
        </a>
      </div>
      <p className="mt-3 text-[0.95rem] leading-relaxed">{MODES.find((m) => m.id === mode)!.hint}</p>
      <TermHelp
        ids={["milestone", "cap", "evidence", "pcc", ...(programId === "sw" ? ["topcit"] : [])]}
        summary={programId === "sw" ? "한도, PCC, TOPCIT이 뭐예요?" : "한도, 증빙, PCC가 뭐예요?"}
        className="mt-3"
      />

      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <section
          aria-label="점수 합계"
          className="bg-nori text-rice sticky top-14 z-20 -mx-4 px-5 py-4 sm:top-16 sm:mx-0 sm:rounded-2xl lg:top-24 lg:order-2 lg:p-6"
        >
          <div className="flex items-end justify-between gap-4 lg:block">
            <p>
              <span className="block text-sm">{isRecords ? "지금까지 한 활동" : "기본 점수"}</span>
              <span className="font-display text-danmuji text-4xl tabular-nums lg:text-6xl">{score.base}</span>
              <span className="text-rice/80"> / {program.baseMax}점</span>
            </p>
            <dl className="grid grid-cols-[auto_auto] gap-x-3 text-sm tabular-nums lg:mt-4 lg:grid-cols-[1fr_auto] lg:gap-y-1.5">
              {program.areas.map((a) => (
                <div key={a.id} className="contents">
                  <dt className="hidden lg:block">{a.name}</dt>
                  <dd className="hidden text-right lg:block">
                    {score.areas[a.id]} / {a.cap}
                  </dd>
                </div>
              ))}
              {rows.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt>{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {program.tierItems && (
            <p className="mt-2 text-sm lg:mt-4">
              필수 활동 {score.tierCount}가지.{" "}
              <strong>{score.maxTier ? `${score.maxTier}까지 지원할 수 있어요.` : "두 가지부터 지원할 수 있어요."}</strong>
            </p>
          )}
        </section>

        <div className="min-w-0 space-y-8">
          <TierPanel programId={programId} score={score} />
          {overlaps.map((note) => (
            <p key={note} className="bg-danmuji-soft rounded-xl p-4 text-sm leading-relaxed">
              <strong>중복 확인</strong> {note}
            </p>
          ))}
          {isRecords ? (
            today && <RecordBook key={programId} programId={programId} today={today} />
          ) : (
            <Calculator programId={programId} score={score} counts={counts} onChange={setCount} />
          )}
          <NextSteps programId={programId} activities={activities} />
          <p className="text-mute text-sm leading-relaxed">
            관리자가 승인한 활동만 점수에 들어가요. 몇 점이면 뽑히는지는 공개되지 않아 이 도구에서도 알려 주지 않아요.
          </p>
          <SourceLinks ids={[program.source, ...(programId === "bootcamp" ? ["notice-milestone"] : [])]} />
        </div>
      </div>
    </>
  );
}
