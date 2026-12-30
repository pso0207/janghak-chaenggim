"use client";
import Link from "next/link";
import { setDemoDate, useToday } from "@/lib/client/store";
import { rules } from "@/lib/data";
import { daysUntil, upcoming } from "@/lib/engine/deadlines";
import { formatDate, formatDday } from "@/lib/format";

export function DeadlineList({ limit, linkWhenClosed = true }: { limit?: number; linkWhenClosed?: boolean }) {
  const { today } = useToday();
  if (!today) return <div className="h-60" aria-hidden />;
  const items = upcoming(today).slice(0, limit);
  if (!items.length)
    return (
      <div className="card">
        이번 신청은 모두 끝났어요.{" "}
        {linkWhenClosed ? (
          <>
            다음 신청 때 필요한 것은{" "}
            <Link className="link font-bold" href="/checklist">
              서류·마감
            </Link>
            에서 볼 수 있어요.
          </>
        ) : (
          "다음 신청 날짜는 새 공지가 나와야 알 수 있어요."
        )}
        <button type="button" className="btn btn-line btn-sm mt-3 flex" onClick={() => setDemoDate(rules.asOf)}>
          신청 기간 때 화면 둘러보기
        </button>
      </div>
    );
  return (
    <ul className="divide-line border-line divide-y border-y">
      {items.map((d) => {
        const left = daysUntil(d.date, today);
        return (
          <li key={d.id} className="flex items-start gap-4 py-4">
            <strong
              className={`w-[4.25rem] shrink-0 rounded-lg py-1.5 text-center text-lg font-extrabold tabular-nums ${left <= 3 ? "bg-danmuji" : "bg-grain"}`}
            >
              {formatDday(left)}
            </strong>
            <div className="min-w-0">
              <p className="font-bold">{d.title}</p>
              <p className="tabular-nums">
                {formatDate(d.date)}까지
                {d.altDate && <span className="text-mute"> · 다른 자료에는 {formatDate(d.altDate)}</span>}
              </p>
              <p className="text-mute mt-0.5 text-sm leading-relaxed">{d.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
