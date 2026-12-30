"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { TermHelp } from "@/components/term-help";
import { PageTitle } from "@/components/ui";
import { courseGroups, termOptions } from "@/lib/catalog";
import { draftStore, exampleStore, toProfile, useHydrated, type Draft } from "@/lib/client/store";
import { rules } from "@/lib/data";
import type { Grade } from "@/lib/engine/completion";
import { formatTerm } from "@/lib/format";
import { TranscriptImport } from "./transcript-import";

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mt-9" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="flex items-center gap-2.5 text-xl font-extrabold">
        <span className="bg-nori text-rice grid size-7 place-items-center rounded-full text-sm">{n}</span>
        {title}
      </h2>
      {hint && <p className="text-mute mt-1.5 text-sm leading-relaxed">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const choice = (on: boolean) =>
  `border-[1.5px] rounded-xl px-4 min-h-13 py-3 font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-sea has-focus-visible:outline-offset-2 ${
    on ? "border-nori bg-danmuji" : "border-line bg-white hover:border-nori/50"
  }`;

export function CheckForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const draft = draftStore.use();
  const [query, setQuery] = useState("");
  // 직접 입력하러 왔으면 예시 학생 보기를 끝낸다.
  useEffect(() => exampleStore.set(null), []);

  const update = (patch: Partial<Draft>) => draftStore.set({ ...draftStore.get(), ...patch });
  const groups = useMemo(() => (draft.department ? courseGroups(draft.department) : []), [draft.department]);
  const visible = useMemo(() => new Set(groups.flatMap((g) => g.rows.map((r) => r.id))), [groups]);
  const chosen = draft.courses.filter((c) => visible.has(c.courseId));
  const untimed = chosen.filter((c) => !c.term).length;
  const profile = toProfile(draft);
  const q = query.replace(/\s/g, "").toLowerCase();

  const toggle = (courseId: string) =>
    update({
      courses: draft.courses.some((c) => c.courseId === courseId)
        ? draft.courses.filter((c) => c.courseId !== courseId)
        : [...draft.courses, { courseId, term: "" }],
    });
  const setTerm = (courseId: string, term: string) =>
    update({ courses: draft.courses.map((c) => (c.courseId === courseId ? { courseId, term } : c)) });

  const status = !profile
    ? "학과와 학년을 골라 주세요"
    : untimed
      ? `수강 시기를 고르지 않은 과목이 ${untimed}개 있어요`
      : chosen.length
        ? `과목 ${chosen.length}개를 골랐어요`
        : "고른 과목이 없어도 결과를 볼 수 있어요";

  if (!hydrated) return <PageTitle title="내 장학금 확인" />;
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="내 장학금 확인">
        세 가지만 고르면 받을 수 있는 장학금이 나와요. 이름과 학번은 필요 없고 입력한 내용은 이 브라우저에만 저장돼요.
      </PageTitle>

      <TranscriptImport />

      <Step n={1} title="학과">
        <div role="radiogroup" aria-labelledby="step-1" className="grid gap-2.5 sm:grid-cols-2">
          {rules.departments.map((d) => (
            <label key={d.id} className={choice(draft.department === d.id)}>
              <input
                type="radio"
                name="department"
                className="sr-only"
                checked={draft.department === d.id}
                onChange={() => update({ department: d.id })}
              />
              {d.name}
            </label>
          ))}
        </div>
      </Step>

      <Step n={2} title="학년">
        <div role="radiogroup" aria-labelledby="step-2" className="grid grid-cols-4 gap-2.5">
          {([1, 2, 3, 4] as Grade[]).map((g) => (
            <label key={g} className={choice(draft.grade === g) + " text-center"}>
              <input type="radio" name="grade" className="sr-only" checked={draft.grade === g} onChange={() => update({ grade: g })} />
              {g}학년
            </label>
          ))}
        </div>
      </Step>

      <Step
        n={3}
        title="들은 과목"
        hint="지금 듣고 있는 과목도 골라 주세요. 언제 들었는지 기억나지 않으면 성적증명서에서 연도와 학기를 확인하세요. 딥러닝, 딥러닝 PBL, 딥러닝프로그래밍은 서로 다른 과목이에요."
      >
        {!draft.department ? (
          <p className="bg-grain rounded-xl p-5">학과를 고르면 신청할 수 있는 트랙의 과목이 나와요.</p>
        ) : (
          <>
            <TermHelp ids={["track", "stage", "regular", "immersion", "sprint"]} summary="초급, 교과형, 몰입형이 뭐예요?" className="mb-4" />
            <label className="block">
              <span className="sr-only">과목 이름으로 찾기</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="과목 이름으로 찾기"
                className="border-line placeholder:text-mute min-h-12 w-full rounded-xl border-[1.5px] bg-white px-4 text-base"
              />
            </label>
            {groups.map((g) => {
              const rows = g.rows.filter((r) => r.name.replace(/\s/g, "").toLowerCase().includes(q));
              if (!rows.length) return null;
              return (
                <fieldset key={g.id} className="mt-6">
                  <legend className="font-extrabold">
                    {g.title}
                    {g.hint && <span className="text-mute ml-2 text-sm font-normal">{g.hint}</span>}
                  </legend>
                  <ul className="border-line divide-line mt-2 divide-y overflow-hidden rounded-2xl border bg-white">
                    {rows.map((r) => {
                      const picked = draft.courses.find((c) => c.courseId === r.id);
                      return (
                        <li key={r.id} className={picked ? "bg-danmuji-soft" : ""}>
                          <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5">
                            <input type="checkbox" checked={!!picked} onChange={() => toggle(r.id)} className="accent-nori size-5 shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold">{r.name}</span>
                              <span className="text-mute block text-sm">{r.labels}</span>
                            </span>
                          </label>
                          {picked && (
                            <div className="flex items-center gap-3 px-4 pb-3 pl-12">
                              <label className="flex w-full flex-wrap items-center gap-2 text-sm font-bold">
                                수강 시기
                                <select
                                  value={picked.term}
                                  onChange={(e) => setTerm(r.id, e.target.value)}
                                  className={`min-h-11 flex-1 rounded-lg border-[1.5px] bg-white px-3 text-base font-normal ${picked.term ? "border-line" : "border-carrot"}`}
                                >
                                  <option value="">골라 주세요</option>
                                  {/* 성적표에서 읽은 시기가 목록에 없을 만큼 오래됐어도 그대로 보여 준다. */}
                                  {picked.term && !termOptions(r.seasonal).some((y) => y.terms.includes(picked.term)) && (
                                    <option value={picked.term}>{formatTerm(picked.term)}</option>
                                  )}
                                  {termOptions(r.seasonal).map((y) => (
                                    <optgroup key={y.year} label={`${y.year}년`}>
                                      {y.terms.map((t) => (
                                        <option key={t} value={t}>
                                          {formatTerm(t)}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </label>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>
              );
            })}
            {q && !groups.some((g) => g.rows.some((r) => r.name.replace(/\s/g, "").toLowerCase().includes(q))) && (
              <p className="bg-grain mt-4 rounded-xl p-5">
                이 학과가 신청할 수 있는 트랙에는 “{query}” 과목이 없어요. 다른 트랙 과목은 이수로 인정되지 않아요.
              </p>
            )}
          </>
        )}
      </Step>

      <div className="border-line bg-rice/95 sticky bottom-[4.4rem] z-20 -mx-4 mt-10 flex items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur sm:bottom-0">
        <p aria-live="polite" className={`text-sm leading-snug ${untimed ? "text-carrot font-bold" : "text-mute"}`}>
          {status}
        </p>
        <button type="button" disabled={!profile || untimed > 0} className="btn btn-dark shrink-0" onClick={() => router.push("/result")}>
          결과 보기
        </button>
      </div>
      {chosen.length > 0 && (
        <button
          type="button"
          className="text-mute link mt-4 min-h-11 text-sm"
          onClick={() => draftStore.set(null)}
        >
          입력한 내용 모두 지우기
        </button>
      )}
    </div>
  );
}
