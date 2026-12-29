"use client";
import { useState, type ReactNode } from "react";
import { sourceById } from "@/lib/data";
import { STATUS_LABEL } from "@/lib/agent/describe";
import type { Inquiry } from "@/lib/agent/types";
import type { Status } from "@/lib/engine/completion";

const STATUS_STYLE: Record<Status, string> = {
  ready: "bg-spinach-soft text-spinach",
  check: "bg-danmuji text-nori",
  short: "bg-carrot-soft text-carrot",
  not_target: "bg-grain text-mute",
  collecting: "bg-sea-soft text-sea",
};

export function StatusBadge({ status, label }: { status: Status; label?: string }) {
  return (
    <span className={`inline-block shrink-0 rounded-md px-2 py-1 text-sm font-bold ${STATUS_STYLE[status]}`}>
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

const shortDate = (iso: string) => iso.slice(5).replace("-", "/").replace(/^0/, "");

export function SourceLinks({ ids, className = "" }: { ids: string[]; className?: string }) {
  const list = [...new Set(ids)].flatMap((id) => sourceById.get(id) ?? []);
  if (!list.length) return null;
  return (
    <ul className={`text-mute space-y-1 text-sm ${className}`} aria-label="근거 자료">
      {list.map((s) => (
        <li key={s.id}>
          <a className="link" href={s.url} target="_blank" rel="noreferrer">
            {s.title}
          </a>{" "}
          <span className="whitespace-nowrap">({shortDate(s.checkedOn)} 확인)</span>
        </li>
      ))}
    </ul>
  );
}

export function CopyButton({ text, label = "복사하기", className = "btn btn-line btn-sm" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" className={className} onClick={copy}>
      <span aria-live="polite">{state === "done" ? "복사했어요" : state === "failed" ? "복사하지 못했어요" : label}</span>
    </button>
  );
}

export function InquiryDraft({ inquiry }: { inquiry: Inquiry }) {
  const mail = inquiry.email
    ? `mailto:${inquiry.email}?subject=${encodeURIComponent("부트캠프 장학금 문의")}&body=${encodeURIComponent(inquiry.body)}`
    : null;
  return (
    <div className="border-line rounded-xl border bg-white p-4">
      <p className="font-bold">{inquiry.label}</p>
      <p className="text-mute mt-0.5 text-sm">
        <a className="link" href={`tel:${inquiry.phone}`}>
          {inquiry.phone}
        </a>
        {inquiry.email && <> · {inquiry.email}</>}
      </p>
      <pre className="bg-grain mt-3 rounded-lg p-3 font-sans text-sm leading-relaxed whitespace-pre-wrap">{inquiry.body}</pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={inquiry.body} label="문의 초안 복사" className="btn btn-dark btn-sm" />
        {mail && (
          <a className="btn btn-line btn-sm" href={mail}>
            메일 앱으로 열기
          </a>
        )}
      </div>
    </div>
  );
}

export function Disclosure({ summary, children, className = "" }: { summary: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={`group ${className}`}>
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <svg viewBox="0 0 12 12" className="size-3 shrink-0 transition-transform group-open:rotate-180" aria-hidden>
          <path d="M1 4l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </summary>
      <div className="pt-1 pb-2">{children}</div>
    </details>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {children && <p className="text-mute mt-2 max-w-[38rem] leading-relaxed">{children}</p>}
    </header>
  );
}
