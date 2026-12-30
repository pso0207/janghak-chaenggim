import type { Metadata } from "next";
import Link from "next/link";
import { TermList } from "@/components/term-help";
import { PageTitle, SourceLinks, StatusBadge } from "@/components/ui";
import { won } from "@/lib/agent/describe";
import { rules, scholarshipById } from "@/lib/data";
import type { Status } from "@/lib/engine/completion";
import { terms } from "@/lib/glossary";

export const metadata: Metadata = { title: "처음 오셨나요?" };

const STEPS = [
  { title: "학과, 학년, 들은 과목을 골라요", text: "성적증명서 PDF를 넣으면 과목과 수강 시기를 찾아 채워 줘요. 지금 듣는 과목처럼 성적표에 없는 것은 직접 골라요.", href: "/check", label: "과목 고르기" },
  { title: "결과와 이유를 봐요", text: "장학금마다 신청할 수 있는지, 안 되면 무엇이 모자란지 나와요. 트랙별로 초급·중급·고급을 얼마나 채웠는지도 볼 수 있어요. 이유 아래에 공식 공지 링크가 있어요.", href: "/result", label: "내 결과 보기" },
  { title: "서류와 마감을 챙겨요", text: "낼 서류를 하나씩 체크하고 마감 날짜를 휴대폰 캘린더에 저장해요. 신청은 공식 사이트에서 직접 해야 해요.", href: "/checklist", label: "서류 보기" },
];
const max = (id: string) => won(scholarshipById.get(id)!.maxAmount!);
const tiers = Object.values(rules.milestoneAward.tiers).map((t) => t.amount);
const SCHOLARSHIPS = [
  { name: "이수 장학금", who: "3·4학년", what: `정해진 과목을 들으면 신청해요. 고급형은 최대 ${max("completion-advanced")}, 중급형은 최대 ${max("completion-intermediate")}이에요.` },
  { name: "부트캠프 마일스톤", who: "이수했거나 이수 예정인 4학년", what: `활동을 점수로 바꿔 뽑아요. 등급에 따라 ${won(Math.min(...tiers))}에서 ${won(Math.max(...tiers))}이에요.` },
  { name: "SW중심대학 마일스톤", who: "정보컴퓨터공학부, 데이터사이언스전공", what: "활동을 쌓는 기간이에요. 신청 시기와 금액은 아직 공지되지 않았어요." },
];
const STATUSES: [Status, string][] = [
  ["ready", "조건을 채웠어요. 마감 전에 공식 사이트에서 신청하세요."],
  ["check", "공지만으로는 정할 수 없는 규칙이 있어요. 카드에 있는 문의 초안을 담당자에게 보내세요."],
  ["short", "아직 모자란 것이 있어요. 무엇이 더 필요한지 카드에 나와요."],
  ["not_target", "학년이나 학과가 맞지 않아요."],
  ["collecting", "지금은 활동을 쌓는 때예요. 신청 공지가 나오면 신청해요."],
];
const HELP = [
  { q: "아직 들은 과목이 없어요", a: "과목을 고르지 않고 결과를 보면 어떤 과목부터 필요한지 나와요.", href: "/check", label: "학과와 학년만 고르기" },
  { q: "마감이 언제인지만 알고 싶어요", a: "남은 날짜와 낼 서류를 한 화면에서 볼 수 있어요.", href: "/checklist", label: "마감 보기" },
  { q: "내 활동이 몇 점인지 궁금해요", a: "활동 개수를 넣으면 점수가 나와요. 계속 기록하려면 활동 기록장을 쓰세요.", href: "/milestone", label: "점수 계산하기" },
  { q: "그냥 물어보고 싶어요", a: "평소 말투로 물어보세요. 자료에 없으면 담당자에게 보낼 글을 만들어 드려요.", href: "/ask", label: "질문하기" },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="처음 오셨나요?">
        장학챙김은 부트캠프 장학금을 받을 수 있는지 알려 주고 서류와 마감을 챙겨 줘요. 로그인하지 않아도 돼요.
      </PageTitle>

      <section aria-labelledby="steps">
        <h2 id="steps" className="text-xl font-extrabold">세 단계면 돼요</h2>
        <ol className="mt-4 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.href} className="card flex gap-4">
              <span className="bg-nori text-rice grid size-8 shrink-0 place-items-center rounded-full font-bold" aria-hidden>{i + 1}</span>
              <div>
                <h3 className="text-lg font-extrabold">{s.title}</h3>
                <p className="mt-1 leading-relaxed">{s.text}</p>
                <Link href={s.href} className="btn btn-line btn-sm mt-3">{s.label}</Link>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="kinds" className="mt-11">
        <h2 id="kinds" className="text-xl font-extrabold">어떤 장학금이 있나요?</h2>
        <ul className="divide-line border-line mt-3 divide-y border-y">
          {SCHOLARSHIPS.map((s) => (
            <li key={s.name} className="py-4">
              <h3 className="font-extrabold">{s.name}</h3>
              <p className="text-mute text-sm">대상: {s.who}</p>
              <p className="mt-1 leading-relaxed">{s.what}</p>
            </li>
          ))}
        </ul>
        <SourceLinks ids={["notice-completion", "notice-milestone", "page-milestone"]} className="mt-3" />
      </section>

      <section aria-labelledby="status" className="mt-11">
        <h2 id="status" className="text-xl font-extrabold">결과에 붙는 표시</h2>
        <ul className="mt-4 space-y-3">
          {STATUSES.map(([status, text]) => (
            <li key={status} className="flex items-start gap-3 leading-relaxed">
              <span className="w-20 shrink-0"><StatusBadge status={status} /></span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="help" className="mt-11">
        <h2 id="help" className="text-xl font-extrabold">이럴 때는 여기로</h2>
        <ul className="divide-line border-line mt-3 divide-y border-y">
          {HELP.map((h) => (
            <li key={h.q} className="py-4">
              <h3 className="font-bold">{h.q}</h3>
              <p className="mt-1 leading-relaxed">{h.a}</p>
              <Link href={h.href} className="link inline-flex min-h-11 items-center text-sm font-bold">{h.label}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="contacts" className="mt-11">
        <h2 id="contacts" className="text-xl font-extrabold">담당자에게 직접 묻기</h2>
        <ul className="divide-line border-line mt-3 divide-y border-y">
          {Object.values(rules.contacts).map((c) => (
            <li key={c.label} className="py-3">
              <p className="font-bold">{c.label}</p>
              <p className="flex flex-wrap gap-x-4">
                <a className="link inline-flex min-h-11 items-center" href={`tel:${c.phone}`}>{c.phone}</a>
                {c.email && <a className="link inline-flex min-h-11 items-center" href={`mailto:${c.email}`}>{c.email}</a>}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="terms" className="mt-11">
        <h2 id="terms" className="mb-4 text-xl font-extrabold">어려운 말 풀이</h2>
        <div className="card"><TermList ids={terms.map((t) => t.id)} /></div>
      </section>
    </div>
  );
}
