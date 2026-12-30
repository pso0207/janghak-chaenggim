"use client";
import { useState } from "react";
import { PageTitle } from "@/components/ui";
import { rules } from "@/lib/data";
import { demoNotices } from "@/lib/notice/demo";
import { display, type Change } from "@/lib/notice/fields";

type Result = { mode: "agent" | "rules"; changes: Change[]; notice: string };

export function StaffView() {
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [approved, setApproved] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isDemo = notice.includes("시연용 가상 공지");

  const analyze = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/notice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ notice }),
      });
      const data = await response.json();
      if (response.ok) {
        setResult({ ...data, notice });
        setApproved([]);
      } else setError(data.error);
    } catch {
      setError("연결이 끊겼어요. 다시 눌러 주세요.");
    }
    setBusy(false);
  };

  const download = () => {
    if (!result) return;
    const changes = result.changes.filter((c) => approved.includes(c.path)).map(({ path, oldValue, newValue, quote }) => ({ path, oldValue, newValue, quote }));
    const body = JSON.stringify({ basedOn: rules.asOf, demo: result.notice.includes("시연용 가상 공지"), changes }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "rules-changes.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <PageTitle title="공지 반영">
        담당자가 쓰는 화면이에요. 새 공지를 붙여 넣으면 지금 규칙과 달라 보이는 값을 찾아 줘요. 여기서 승인해도 앱에 바로 반영되지는 않아요.
      </PageTitle>
      <ol className="border-line mb-8 list-decimal space-y-1.5 rounded-2xl border bg-white py-4 pr-5 pl-10 leading-relaxed">
        <li>새 공지 본문을 복사해 붙여 넣어요. 처음이라면 가상 공지로 연습해 보세요.</li>
        <li>기존 값과 새 값, 근거 문장을 읽고 맞는 줄만 체크해요.</li>
        <li>변경 파일을 내려받아 앱 관리자에게 보내요. 관리자가 규칙을 고치고 검사한 뒤 배포해요.</li>
      </ol>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-labelledby="notice-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="notice-title" className="text-xl font-extrabold">
              새 공지
            </h2>
            {isDemo && <strong className="bg-sea-soft text-sea rounded-md px-2 py-1 text-sm">시연용 가상 공지</strong>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {demoNotices.map((d) => (
              <button key={d.id} type="button" className="btn btn-line btn-sm" onClick={() => setNotice(d.text)}>
                {d.title}
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="sr-only">공지 본문</span>
            <textarea
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              rows={13}
              maxLength={12000}
              placeholder="공지 본문을 붙여 넣으세요."
              className="border-line placeholder:text-mute w-full rounded-xl border-[1.5px] bg-white p-4 text-base leading-relaxed"
            />
          </label>
          <button type="button" className="btn btn-dark mt-3 w-full" disabled={busy || notice.trim().length < 10} onClick={analyze}>
            {busy ? "비교하고 있어요" : "지금 규칙과 비교하기"}
          </button>
          {error && (
            <p role="alert" className="text-carrot mt-2 font-bold">
              {error}
            </p>
          )}
        </section>

        <section aria-labelledby="changes-title" aria-live="polite">
          <h2 id="changes-title" className="text-xl font-extrabold">
            바뀐 것으로 보이는 규칙
          </h2>
          {!result ? (
            <p className="bg-grain mt-3 rounded-xl p-5">공지를 비교하면 기존 값과 새 값, 근거 문장이 여기에 나와요.</p>
          ) : (
            <>
              <p className="text-mute mt-1 text-sm">
                {result.mode === "agent" ? "AI가 찾은 후보예요. 공지에 글자 그대로 있는 문장만 남겼어요." : "AI 없이 정해 둔 낱말로 찾은 후보예요. 놓친 값이 있을 수 있으니 공지를 함께 읽어 주세요."}
              </p>
              {result.changes.length === 0 ? (
                <p className="bg-grain mt-3 rounded-xl p-5">지금 규칙과 다른 값을 찾지 못했어요.</p>
              ) : (
                <>
                  <ul className="border-line divide-line mt-3 divide-y overflow-hidden rounded-2xl border bg-white">
                    {result.changes.map((c) => {
                      const on = approved.includes(c.path);
                      return (
                        <li key={c.path} className={on ? "bg-danmuji-soft" : ""}>
                          <label className="flex cursor-pointer items-start gap-3 p-4">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={() => setApproved(on ? approved.filter((p) => p !== c.path) : [...approved, c.path])}
                              className="accent-nori mt-0.5 size-6 shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold">{c.label}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                                <del className="text-mute">{display(c.path, c.oldValue)}</del>
                                <span className="sr-only">에서 바뀐 값</span>
                                <ins className="bg-spinach-soft text-spinach rounded px-1.5 font-bold no-underline">{display(c.path, c.newValue)}</ins>
                              </span>
                              <q className="text-mute mt-2 block text-sm leading-relaxed">{c.quote}</q>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <button type="button" className="btn btn-yellow mt-4 w-full" disabled={!approved.length} onClick={download}>
                    {approved.length ? `승인한 ${approved.length}줄 내려받기` : "반영할 줄을 골라 주세요"}
                  </button>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
