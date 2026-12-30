"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { rules } from "@/lib/data";
import { rememberUrlDate, setDemoDate, useToday } from "@/lib/client/store";
import { formatDate } from "@/lib/format";
import { Disclosure } from "@/components/ui";

const NAV = [
  { href: "/check", label: "내 장학금", match: ["/check", "/result"], icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
  { href: "/checklist", label: "서류·마감", match: ["/checklist"], icon: "M5 7l2 2 3-4M5 16l2 2 3-4M13 8h7M13 17h7" },
  { href: "/milestone", label: "마일스톤", match: ["/milestone"], icon: "M5 20V11M12 20V4M19 20v-6" },
  { href: "/ask", label: "질문하기", match: ["/ask"], icon: "M4 5h16v11H11l-5 4v-4H4z" },
];

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname();
  return NAV.map((n) => {
    const active = n.match.includes(path);
    return (
      <Link
        key={n.href}
        href={n.href}
        aria-current={active ? "page" : undefined}
        className={
          mobile
            ? `flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-xs font-bold ${active ? "text-nori" : "text-mute"}`
            : `rounded-lg px-3 py-2 text-[0.95rem] font-bold ${active ? "bg-danmuji" : "text-mute hover:text-nori"}`
        }
      >
        {mobile && (
          <span className={`rounded-full px-4 py-1 ${active ? "bg-danmuji" : ""}`}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={n.icon} />
            </svg>
          </span>
        )}
        {n.label}
      </Link>
    );
  });
}

function DemoDate() {
  const { today, isDemo } = useToday();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-nori">시연 날짜 바꾸기</span>
        <input
          type="date"
          value={today ?? ""}
          onChange={(e) => e.target.value && setDemoDate(e.target.value)}
          className="border-line min-h-11 rounded-lg border bg-white px-3 text-nori"
        />
      </label>
      {isDemo ? (
        <button type="button" className="btn btn-line btn-sm" onClick={() => setDemoDate(null)}>
          오늘로 되돌리기
        </button>
      ) : (
        today !== rules.asOf && (
          <button type="button" className="btn btn-line btn-sm" onClick={() => setDemoDate(rules.asOf)}>
            신청 기간 화면 보기
          </button>
        )
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { today, isDemo } = useToday();
  useEffect(rememberUrlDate, []);
  return (
    <>
      <a href="#main" className="bg-nori text-rice sr-only z-50 rounded-lg px-4 py-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        본문으로 건너뛰기
      </a>
      {isDemo && today && (
        <p className="bg-nori text-rice px-4 py-2 text-center text-sm">
          {formatDate(today)} 기준으로 보고 있어요.{" "}
          <button type="button" className="font-bold underline underline-offset-4" onClick={() => setDemoDate(null)}>
            오늘로 되돌리기
          </button>
        </p>
      )}
      <div className="border-line bg-rice/95 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:h-16">
          <Link href="/" className="font-display flex items-center gap-2 text-2xl">
            <Image src="/mascot-face.webp" alt="" width={34} height={34} priority />
            장학챙김
          </Link>
          <div className="flex items-center gap-1">
            <nav aria-label="주요 메뉴" className="hidden gap-1 sm:flex">
              <NavLinks />
            </nav>
            <Link href="/guide" className="text-mute hover:text-nori inline-flex min-h-11 items-center rounded-lg px-3 text-[0.95rem] font-bold">
              도움말
            </Link>
          </div>
        </div>
      </div>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-7 pb-14 sm:pt-10">
        {children}
      </main>
      <footer className="border-line text-mute border-t bg-white pb-24 text-sm sm:pb-10">
        <div className="mx-auto max-w-5xl space-y-4 px-4 pt-8">
          <p className="text-base font-bold text-nori">학생이 만든 비공식 도구예요. 최종 결과는 사업단 공식 기록을 따라요.</p>
          <p>
            규칙 기준일 {rules.asOf} · 입력한 과목과 학년은 이 브라우저에만 저장돼요.
          </p>
          <Disclosure summary="심사위원·담당자용 메뉴" className="border-line rounded-xl border px-4">
            <p className="mb-3 leading-relaxed">학생은 쓰지 않아도 돼요. 날짜를 바꾸면 신청 기간이 지난 뒤에도 기간 중 화면을 볼 수 있어요.</p>
            <DemoDate />
            <Link href="/staff" className="link inline-flex min-h-11 items-center font-bold">
              담당자 화면
            </Link>
          </Disclosure>
        </div>
      </footer>
      <nav aria-label="주요 메뉴" className="border-line fixed inset-x-0 bottom-0 z-30 flex border-t bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        <NavLinks mobile />
      </nav>
    </>
  );
}
