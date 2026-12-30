"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { DeadlineList } from "@/components/deadline-list";
import { PageTitle, SourceLinks } from "@/components/ui";
import { checkedStore, useProfile, useToday } from "@/lib/client/store";
import { rules, scholarshipById, sourceById } from "@/lib/data";
import { buildIcs, completionPhase, isCertificateValid, milestoneOpen, upcoming } from "@/lib/engine/deadlines";
import { judge } from "@/lib/engine/strategy";
import { formatDate } from "@/lib/format";

const NOTICE = sourceById.get("notice-completion")!.url;
const MILESTONE_NOTICE = sourceById.get("notice-milestone")!.url;
type Doc = { id: string; name: string; note: string; href?: string; hrefLabel?: string };
type Section = { title: string; period: string; where: { label: string; href: string }; docs: Doc[]; certificate?: boolean };
type Plan = { id: string; label: string; sections: Section[]; sources: string[]; warning?: string };

const mid = scholarshipById.get("completion-intermediate")!;
const milestone = scholarshipById.get("milestone-bootcamp")!;
const PLANS: Plan[] = [
  {
    id: "completion",
    label: "중급형·고급형",
    sources: ["notice-completion", "apply-advanced"],
    warning: "신청 화면에는 보완 기한이 성적확정일부터 3일 이내라고 적혀 있어요. 확인되기 전에는 1월 8일 전에 끝내세요.",
    sections: [
      {
        title: "신청할 때",
        period: `${formatDate(mid.applyUntil!)}까지`,
        where: { label: "이수신청 열기", href: mid.applyUrl },
        docs: [{ id: "plan", name: "활동계획서", note: "양식은 12월 3일 공지에 첨부되어 있어요.", href: NOTICE, hrefLabel: "양식 공지 열기" }],
      },
      {
        title: "서류 보완 때",
        period: `${formatDate(mid.supplementFrom!)}부터 ${formatDate(mid.supplementUntil!)} 23:59까지`,
        where: { label: "마이페이지 열기", href: mid.supplementUrl! },
        certificate: true,
        docs: [
          { id: "report", name: "활동결과보고서 및 장학금신청서", note: "양식은 12월 3일 공지에 첨부되어 있어요.", href: NOTICE, hrefLabel: "양식 공지 열기" },
          { id: "transcript", name: "성적증명서", note: "성적이 확정되는 1월 6일 이후에 인터넷증명발급시스템에서 발급한 것만 인정해요.", href: sourceById.get("certificate")!.url, hrefLabel: "발급 사이트 열기" },
          { id: "bankbook", name: "통장사본", note: "장학금을 받을 계좌의 통장이에요. 이 도구에는 계좌번호를 적지 마세요." },
        ],
      },
    ],
  },
  {
    id: "milestone",
    label: "부트캠프 마일스톤",
    sources: milestone.sources,
    sections: [
      {
        title: "신청할 때",
        period: `${formatDate(milestone.applyUntil!)}까지`,
        where: { label: "마일스톤 신청 열기", href: milestone.applyUrl },
        docs: [
          { id: "activities", name: "활동 실적 등록", note: "관리자가 승인한 활동만 점수가 돼요.", href: MILESTONE_NOTICE, hrefLabel: "공지 열기" },
          { id: "evidence", name: "활동별 증빙서류", note: "AI융합교육원이 운영한 프로그램은 증빙을 내지 않아도 돼요." },
        ],
      },
    ],
  },
  {
    id: "basic",
    label: "초급형",
    sources: rules.basicCertificate.sources,
    warning: "신청 화면은 1월 10일, 공지는 1월 17일이 마감이에요. 빠른 날짜에 맞추는 게 안전해요.",
    sections: [
      {
        title: "신청할 때",
        period: `${formatDate([...rules.basicCertificate.applyUntil].sort()[0])}까지`,
        where: { label: "이수신청 열기", href: rules.basicCertificate.applyUrl },
        docs: [{ id: "transcript", name: "성적증명서", note: "초급형은 장학금 없이 이수증만 나와요.", href: sourceById.get("certificate")!.url, hrefLabel: "발급 사이트 열기" }],
      },
    ],
  },
];

function CertificateCheck() {
  const [date, setDate] = useState("");
  const valid = date && isCertificateValid(date);
  return (
    <div className="bg-grain mt-4 rounded-xl p-4">
      <label className="block font-bold">
        성적증명서 발급일
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border-line mt-2 block min-h-12 w-full rounded-lg border bg-white px-3 font-normal sm:w-60"
        />
      </label>
      <p aria-live="polite" className={`mt-2 text-sm font-bold ${!date ? "text-mute" : valid ? "text-spinach" : "text-carrot"}`}>
        {!date
          ? "발급일을 넣으면 낼 수 있는 증명서인지 알려 줘요."
          : valid
            ? "1월 6일 이후에 발급해서 낼 수 있어요."
            : "성적이 확정되기 전에 발급했어요. 1월 6일 이후에 다시 발급하세요."}
      </p>
    </div>
  );
}

function downloadIcs(today: string) {
  const url = URL.createObjectURL(new Blob([buildIcs(upcoming(today))], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "장학챙김_마감.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ChecklistView() {
  const { today } = useToday();
  const checked = checkedStore.use();
  const { profile } = useProfile();
  const [picked, setPicked] = useState<string | null>(null);
  const j = profile && judge(profile);
  const suggested =
    j && j.intermediate.status !== "ready" && j.advanced.status !== "ready" && j.milestoneBootcamp.status === "ready" ? "milestone" : "completion";
  const plan = PLANS.find((p) => p.id === (picked ?? suggested))!;
  const toggle = (key: string) => checkedStore.set(checked.includes(key) ? checked.filter((k) => k !== key) : [...checked, key]);
  const phase = today ? completionPhase(today) : null;
  const closed = today && (plan.id === "completion" ? phase === "closed" : plan.id === "milestone" ? !milestoneOpen(today) : today > [...rules.basicCertificate.applyUntil].sort()[1]);
  const total = plan.sections.flatMap((s) => s.docs.map((d) => `${plan.id}:${s.title}:${d.id}`));
  const done = total.filter((k) => checked.includes(k)).length;

  return (
    <>
      <PageTitle title="서류·마감">신청할 때 내는 서류와 나중에 보완하는 서류가 달라요. 시기별로 나눠 챙기세요.</PageTitle>
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
        <div>
          <div role="group" aria-label="장학금 고르기" className="border-line flex gap-1 overflow-x-auto border-b">
            {PLANS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === plan.id}
                onClick={() => setPicked(p.id)}
                className={`min-h-12 shrink-0 border-b-[3px] px-3 font-bold whitespace-nowrap ${p.id === plan.id ? "border-nori" : "text-mute border-transparent"}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {!profile && (
            <p className="text-mute mt-4 text-sm leading-relaxed">
              어떤 장학금인지 모르겠다면{" "}
              <Link href="/check" className="link font-bold">
                내 장학금
              </Link>
              에서 먼저 확인하세요.
            </p>
          )}

          <div className="mt-5 flex items-center gap-4">
            <Image src="/mascot-checklist.webp" alt="" width={574} height={640} className="w-20" />
            <p className="text-lg font-extrabold">
              {closed ? "이번 신청은 끝났어요. 다음 신청 때 필요한 것" : done === total.length ? "모두 챙겼어요" : `${total.length}개 중 ${done}개 챙겼어요`}
            </p>
          </div>

          {plan.sections.map((s) => (
            <section key={s.title} className="card mt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold">{s.title}</h2>
                  <p className="text-mute tabular-nums">{closed ? `이번에는 ${s.period}였어요` : s.period}</p>
                </div>
                <a className="btn btn-line btn-sm" href={s.where.href} target="_blank" rel="noreferrer">
                  {s.where.label}
                </a>
              </div>
              <ul className="divide-line mt-3 divide-y">
                {s.docs.map((d) => {
                  const key = `${plan.id}:${s.title}:${d.id}`;
                  const on = checked.includes(key);
                  return (
                    <li key={d.id} className="py-3">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input type="checkbox" checked={on} onChange={() => toggle(key)} className="accent-nori mt-0.5 size-6 shrink-0" />
                        <span>
                          <span className={`block font-bold ${on ? "text-mute line-through" : ""}`}>{d.name}</span>
                          <span className="text-mute block text-sm leading-relaxed">{d.note}</span>
                        </span>
                      </label>
                      {d.href && (
                        <a className="link ml-9 inline-flex min-h-11 items-center text-sm font-bold" href={d.href} target="_blank" rel="noreferrer">
                          {d.hrefLabel}
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
              {s.certificate && !closed && <CertificateCheck />}
            </section>
          ))}
          {plan.warning && !closed && (
            <p className="bg-danmuji-soft mt-4 rounded-xl p-4 leading-relaxed">
              <strong>확인 필요</strong> {plan.warning}
            </p>
          )}
          <SourceLinks ids={plan.sources} className="mt-5" />
        </div>

        <aside aria-labelledby="deadline-title">
          <h2 id="deadline-title" className="mb-3 text-xl font-extrabold">
            남은 마감
          </h2>
          <DeadlineList linkWhenClosed={false} />
          {today && upcoming(today).length > 0 && (
            <>
              <button type="button" className="btn btn-yellow mt-4 w-full" onClick={() => downloadIcs(today)}>
                캘린더에 저장하기(.ics)
              </button>
              <p className="text-mute mt-2 text-sm">3일 전과 1일 전 오전 9시에 알림이 울려요.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
