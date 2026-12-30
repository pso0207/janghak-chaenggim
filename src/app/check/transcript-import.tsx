"use client";
import { useId, useRef, useState } from "react";
import { Disclosure } from "@/components/ui";
import { courseGroups } from "@/lib/catalog";
import { draftStore } from "@/lib/client/store";
import { courseName, departmentById } from "@/lib/data";
import type { DepartmentId } from "@/lib/data";
import { formatTerm } from "@/lib/format";
import { parseTranscript, type FoundCourse } from "@/lib/transcript/parse";

const MAX_BYTES = 10 * 1024 * 1024;
const PASTE = "성적 화면에서 과목 표를 복사해 아래에 붙여 넣어 주세요.";
type Review = { courses: FoundCourse[]; outside: string[]; department: DepartmentId | null; picked: string[] };
type State = { step: "idle" | "reading" } | { step: "error"; message: string } | { step: "done"; count: number; untimed: number } | ({ step: "review" } & Review);

const NOTE = {
  similar: (c: FoundCourse) => `성적표에는 “${c.readAs}”라고 적혀 있어요. 같은 과목이면 골라 주세요.`,
  failed: () => "F, U, 철회 표시가 있어 빼 뒀어요. 이수한 과목이면 골라 주세요.",
};

export function TranscriptImport() {
  const fileRef = useRef<HTMLInputElement>(null);
  const pasteId = useId();
  const [state, setState] = useState<State>({ step: "idle" });
  const [pasted, setPasted] = useState("");

  const review = (lines: string[]) => {
    const { courses, departments } = parseTranscript(lines);
    if (!courses.length)
      return setState({
        step: "error",
        message: lines.length
          ? "부트캠프 과목을 찾지 못했어요. 영문 성적표라면 국문으로 넣고, 그래도 안 되면 아래에서 직접 골라 주세요."
          : `이 PDF에는 읽을 수 있는 글자가 없어요. 스캔하거나 사진으로 만든 파일일 수 있어요. ${PASTE}`,
      });
    const chosen = draftStore.get().department;
    const department = chosen ?? (departments.length === 1 ? departments[0] : null);
    const allowed = department && new Set(courseGroups(department).flatMap((g) => g.rows.map((r) => r.id)));
    const usable = courses.filter((c) => !allowed || allowed.has(c.courseId));
    setState({
      step: "review",
      courses: usable,
      outside: courses.filter((c) => !usable.includes(c)).map((c) => courseName(c.courseId)),
      department: chosen ? null : department,
      picked: usable.filter((c) => !c.note).map((c) => c.courseId),
    });
  };

  const open = async (load: () => Promise<ArrayBuffer>) => {
    setState({ step: "reading" });
    try {
      const data = await load();
      const { readPdf } = await import("@/lib/transcript/pdf");
      review(await readPdf(data));
    } catch (e) {
      setState({
        step: "error",
        message:
          (e as Error)?.name === "PasswordException"
            ? `암호가 걸린 PDF라 열 수 없어요. ${PASTE}`
            : `이 파일을 읽지 못했어요. PDF가 맞는지 확인해 주세요. 계속 안 되면 ${PASTE}`,
      });
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith("image/")) return setState({ step: "error", message: `사진은 아직 읽지 못해요. PDF로 넣거나 ${PASTE}` });
    if (file.size > MAX_BYTES) return setState({ step: "error", message: "파일이 10MB보다 커요. 성적증명서 PDF가 맞는지 확인해 주세요." });
    void open(() => file.arrayBuffer());
  };

  const apply = (r: Review) => {
    const draft = draftStore.get();
    const added = r.courses
      .filter((c) => r.picked.includes(c.courseId))
      .map(({ courseId, term }) => ({ courseId, term: term || (draft.courses.find((c) => c.courseId === courseId)?.term ?? "") }));
    draftStore.set({
      ...draft,
      department: draft.department ?? r.department,
      courses: [...draft.courses.filter((c) => !added.some((a) => a.courseId === c.courseId)), ...added],
    });
    setPasted("");
    setState({ step: "done", count: added.length, untimed: added.filter((c) => !c.term).length });
  };

  return (
    <section className="card" aria-labelledby="import-title">
      <h2 id="import-title" className="text-lg font-extrabold">성적표로 한 번에 채우기</h2>
      <p className="text-mute mt-1 text-sm leading-relaxed">
        성적증명서 PDF에서 과목과 수강 시기를 찾아 드려요. 파일은 이 브라우저 안에서만 읽고 어디에도 보내거나 저장하지 않아요. 성적표가 없으면 아래에서 직접 고르세요.
      </p>

      {state.step === "review" ? (
        <div className="mt-4">
          <h3 className="font-bold" role="status">
            {state.courses.length ? `과목 ${state.courses.length}개를 찾았어요. 맞는지 확인해 주세요.` : "이 학과 트랙에 들어가는 과목은 없어요."}
          </h3>
          <ul className="border-line divide-line mt-3 divide-y overflow-hidden rounded-xl border">
            {state.courses.map((c) => {
              const on = state.picked.includes(c.courseId);
              return (
                <li key={c.courseId} className={on ? "bg-danmuji-soft" : ""}>
                  <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => setState({ ...state, picked: on ? state.picked.filter((id) => id !== c.courseId) : [...state.picked, c.courseId] })}
                      className="accent-nori mt-0.5 size-5 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-bold">{courseName(c.courseId)}</span>
                        <span className={`text-sm ${c.term ? "text-mute" : "text-carrot font-bold"}`}>{c.term ? formatTerm(c.term) : "시기는 직접 골라야 해요"}</span>
                      </span>
                      {c.note && <span className="text-mute mt-1 block text-sm leading-relaxed">{NOTE[c.note](c)}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {state.outside.length > 0 && (
            <p className="text-mute mt-3 text-sm leading-relaxed">이 학과가 신청할 수 있는 트랙에 없어서 뺀 과목: {state.outside.join(", ")}</p>
          )}
          {state.department && (
            <p className="mt-3 text-sm leading-relaxed">
              학과는 <strong>{departmentById.get(state.department)!.name}</strong>으로 채울게요. 다르면 아래에서 바꿔 주세요.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-dark btn-sm" disabled={!state.picked.length} onClick={() => apply(state)}>
              고른 {state.picked.length}과목 채우기
            </button>
            <button type="button" className="btn btn-line btn-sm" onClick={() => setState({ step: "idle" })}>
              취소
            </button>
          </div>
        </div>
      ) : (
        <>
          <div aria-live="polite">
            {state.step === "error" && <p className="bg-carrot-soft mt-4 rounded-xl p-3.5 text-sm leading-relaxed">{state.message}</p>}
            {state.step === "done" && (
              <p className="bg-spinach-soft mt-4 rounded-xl p-3.5 text-sm leading-relaxed">
                <strong>과목 {state.count}개를 채웠어요.</strong>{" "}
                {state.untimed > 0 ? `${state.untimed}개는 수강 시기를 찾지 못했으니 아래에서 골라 주세요.` : "학과와 학년도 맞는지 아래에서 확인해 주세요."}
              </p>
            )}
          </div>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="성적증명서 PDF" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="btn btn-dark btn-sm" disabled={state.step === "reading"} onClick={() => fileRef.current?.click()}>
              {state.step === "reading" ? "읽는 중이에요" : "성적증명서 PDF 고르기"}
            </button>
            <button
              type="button"
              className="link text-mute min-h-11 text-sm"
              disabled={state.step === "reading"}
              onClick={() => void open(async () => (await fetch("/sample-transcript.pdf")).arrayBuffer())}
            >
              가상 성적표로 해 보기
            </button>
          </div>
          <Disclosure summary="PDF가 없으면 복사해서 붙여 넣기" className="border-line mt-3 border-t pt-1 text-sm">
            <label htmlFor={pasteId} className="text-mute block leading-relaxed">
              학교 성적 화면에서 연도, 학기, 과목명이 보이는 표를 복사해 붙여 넣으세요. 이름과 학번은 빼도 돼요.
            </label>
            <textarea
              id={pasteId}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              rows={5}
              placeholder={"2026학년도 1학기\n컴퓨터알고리즘  3\n2026학년도 여름계절\nAI 스프린트 PBL  3"}
              className="border-line placeholder:text-mute mt-2 w-full rounded-xl border-[1.5px] bg-white p-3 text-base"
            />
            <button type="button" className="btn btn-line btn-sm mt-2" disabled={!pasted.trim()} onClick={() => review(pasted.split(/\r?\n/))}>
              과목 찾기
            </button>
          </Disclosure>
        </>
      )}
    </section>
  );
}
