"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Disclosure, InquiryDraft } from "@/components/ui";
import { answerFromFaq } from "@/lib/agent/fallback";
import { maskPersonal } from "@/lib/agent/mask";
import type { Answer, ChatMessage } from "@/lib/agent/types";
import { useProfile, useToday } from "@/lib/client/store";
import { departmentById, faqById } from "@/lib/data";

const FREQUENT = ["deadline-apply", "docs-supplement", "recent-ratio", "order", "transcript-date", "national-scholarship"];
type Turn = { role: "user"; text: string; masked: boolean } | { role: "assistant"; answer: Answer } | { role: "error"; text: string };

const LINK_LABEL: Record<string, string> = {
  "/check": "내 상황으로 확인하기",
  "/checklist": "서류와 마감 보기",
  "/milestone": "점수 계산하기",
};
const STATUS_NOTE = {
  confirmed: { label: "공식 자료로 확인", style: "bg-spinach-soft text-spinach" },
  check: { label: "확인 필요", style: "bg-danmuji text-nori" },
  unknown: { label: "자료에 없음", style: "bg-carrot-soft text-carrot" },
  info: null,
};

function AnswerCard({ answer }: { answer: Answer }) {
  const note = STATUS_NOTE[answer.status];
  return (
    <div className="border-line max-w-[40rem] rounded-2xl rounded-tl-sm border bg-white p-4">
      {answer.mode === "search" && (
        <p className="text-mute mb-2 text-sm">
          지금은 간단 검색으로 답하고 있어요.
          {answer.matched && <span className="mt-1 block">가장 비슷한 질문: {answer.matched}</span>}
        </p>
      )}
      {answer.mode === "verbatim" && <p className="text-mute mb-2 text-sm">숫자를 확실히 하려고 공식 답변을 그대로 보여 드려요.</p>}
      {note && <span className={`mb-2 inline-block rounded-md px-2 py-1 text-sm font-bold ${note.style}`}>{note.label}</span>}
      <p className="leading-relaxed whitespace-pre-line">{answer.text}</p>
      {answer.link && LINK_LABEL[answer.link] && (
        <Link href={answer.link} className="btn btn-line btn-sm mt-3">
          {LINK_LABEL[answer.link]}
        </Link>
      )}
      {answer.citations.length > 0 && (
        <ul className="border-line text-mute mt-4 space-y-1 border-t pt-3 text-sm" aria-label="근거 자료">
          {answer.citations.map((c) => (
            <li key={c.id}>
              <a className="link" href={c.url} target="_blank" rel="noreferrer">
                {c.title}
              </a>{" "}
              <span className="whitespace-nowrap">({c.checkedOn} 확인)</span>
            </li>
          ))}
        </ul>
      )}
      {answer.inquiry && (
        <Disclosure summary="담당자에게 물어보기" className="bg-danmuji-soft mt-4 rounded-xl px-4 py-1">
          <InquiryDraft inquiry={answer.inquiry} />
        </Disclosure>
      )}
    </div>
  );
}

export function AskView() {
  const fromResult = useSearchParams().get("from") === "result";
  const { today, isDemo } = useToday();
  const { profile } = useProfile();
  const [share, setShare] = useState(fromResult);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef<HTMLLIElement>(null);

  useEffect(() => {
    last.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [turns.length]);

  const askFrequent = (id: string) =>
    setTurns((t) => [...t, { role: "user", text: faqById.get(id)!.question, masked: false }, { role: "assistant", answer: answerFromFaq(id) }]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    // 학번과 연락처는 브라우저를 떠나기 전에 가린다.
    const { text, masked } = maskPersonal(input.trim());
    const history: ChatMessage[] = turns.flatMap((t): ChatMessage[] =>
      t.role === "user" ? [{ role: "user", text: t.text }] : t.role === "assistant" ? [{ role: "assistant", text: t.answer.text.slice(0, 2000) }] : [],
    );
    setTurns((t) => [...t, { role: "user", text, masked }]);
    setInput("");
    setBusy(true);
    let next: Turn;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [...history, { role: "user", text }].slice(-9),
          profile: share ? profile : null,
          ...(isDemo && today ? { today } : {}),
        }),
      });
      const data = await response.json();
      next = response.ok ? { role: "assistant", answer: data } : { role: "error", text: data.error };
    } catch {
      next = { role: "error", text: "연결이 끊겼어요. 인터넷을 확인하고 다시 보내 주세요." };
    }
    setTurns((t) => [...t, next]);
    setBusy(false);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight sm:text-4xl">질문하기</h1>
          <p className="text-mute mt-2 leading-relaxed">공식 자료에 있는 내용만 근거와 함께 답해요. 자료에 없으면 담당자에게 보낼 문의 초안을 만들어 드려요.</p>
        </div>
        <Image src="/mascot-question.webp" alt="" width={640} height={620} priority className="w-24 shrink-0 sm:w-36" />
      </header>

      <section aria-label="자주 묻는 질문" className="mt-6">
        <h2 className="mb-2 font-extrabold">자주 묻는 질문</h2>
        <ul className="flex flex-wrap gap-2">
          {FREQUENT.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => askFrequent(id)} className="border-line hover:border-nori min-h-11 rounded-xl border bg-white px-3.5 py-2 text-left text-[0.95rem]">
                {faqById.get(id)!.question}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ol className="mt-8 space-y-4" aria-live="polite">
        {turns.map((t, i) => (
          <li key={i} ref={i === turns.length - 1 ? last : undefined} className="scroll-mt-24">
            {t.role === "user" ? (
              <div className="ml-auto w-fit max-w-[85%]">
                <p className="bg-nori text-rice rounded-2xl rounded-tr-sm px-4 py-3 leading-relaxed whitespace-pre-line">{t.text}</p>
                {t.masked && <p className="text-mute mt-1 text-right text-sm">개인정보로 보이는 부분은 가리고 보냈어요.</p>}
              </div>
            ) : t.role === "assistant" ? (
              <AnswerCard answer={t.answer} />
            ) : (
              <p role="alert" className="bg-carrot-soft text-carrot w-fit rounded-xl px-4 py-3 font-bold">
                {t.text}
              </p>
            )}
          </li>
        ))}
        {busy && (
          <li className="text-mute flex items-center gap-2" role="status">
            <span className="bg-danmuji size-3 animate-pulse rounded-full" aria-hidden /> 공식 자료를 찾고 있어요
          </li>
        )}
      </ol>

      <form onSubmit={send} className={`-mx-4 mt-8 px-4 py-3 ${turns.length ? "bg-rice/95 sticky bottom-[4.4rem] z-20 backdrop-blur sm:bottom-0" : ""}`}>
        {profile && (
          <label className="mb-2 flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="accent-nori size-5" />
            내 상황 함께 보내기 ({departmentById.get(profile.department)!.short} {profile.grade}학년, 과목 {profile.courses.length}개)
          </label>
        )}
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">질문</span>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder="예: 스프린트 안 들었는데 중급 돼요?"
              className="border-nori placeholder:text-mute min-h-13 w-full rounded-xl border-[1.5px] bg-white px-4 text-base"
            />
          </label>
          <button type="submit" disabled={busy || !input.trim()} className="btn btn-dark min-h-13 shrink-0">
            보내기
          </button>
        </div>
        <p className="text-mute mt-2 text-xs leading-relaxed">
          질문과 답에 필요한 상황만 AI로 전송돼요. 이름, 학번, 계좌번호는 적지 마세요.
        </p>
      </form>
    </div>
  );
}
