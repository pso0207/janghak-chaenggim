"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { RatioBar } from "@/components/ratio-bar";
import { TermHelp } from "@/components/term-help";
import { Disclosure, InquiryDraft, SourceLinks, StatusBadge } from "@/components/ui";
import { explain, modelName, trackName, won } from "@/lib/agent/describe";
import { buildInquiry } from "@/lib/agent/tools";
import { courseHint } from "@/lib/catalog";
import { exampleStore, useHydrated, useProfile, useToday } from "@/lib/client/store";
import { courseName, departmentById, questionById, rules, scholarshipById } from "@/lib/data";
import type { CompletionResult, Profile, Status } from "@/lib/engine/completion";
import { completionPhase, milestoneOpen } from "@/lib/engine/deadlines";
import { judge, type Judgement } from "@/lib/engine/strategy";
import { formatDate, formatTerm } from "@/lib/format";
import { TrackProgress } from "./track-progress";

const describeProfile = (p: Profile) => {
  const courses = p.courses.map((c) => `${courseName(c.courseId)}(${formatTerm(c.term)})`).join(", ");
  return `${departmentById.get(p.department)!.short} ${p.grade}학년이고 들은 과목은 ${courses || "아직 없"}${courses ? "입니다" : "습니다"}.`;
};

function Questions({ ids, profile }: { ids: string[]; profile: Profile }) {
  return ids.map((id) => {
    const q = questionById.get(id);
    if (!q) return null;
    return (
      <Disclosure key={id} summary={`확인할 것: ${q.title}`} className="bg-danmuji-soft mt-3 rounded-xl px-4 py-1">
        <p className="mb-3 leading-relaxed">{q.why}</p>
        <InquiryDraft inquiry={buildInquiry(q.contact, describeProfile(profile), q.ask)} />
      </Disclosure>
    );
  });
}

function Missing({ result }: { result: CompletionResult }) {
  if (!result.missingSlots.length) return null;
  const nothingOffered = result.missingSlots.some(
    (m) => m.candidates.length > 0 && m.candidates.every((id) => courseHint(result.track, id).missing),
  );
  return (
    <div className="mt-5">
      <h4 className="font-bold">더 필요한 것</h4>
      <ul className="mt-2 space-y-3">
        {result.missingSlots.map((slot) => (
          <li key={slot.label} className="border-nori/40 rounded-xl border-[1.5px] border-dashed p-3.5">
            <p className="font-bold">{slot.label}</p>
            <ul className="mt-1.5 space-y-1.5 text-sm">
              {slot.candidates.map((id) => {
                const hint = courseHint(result.track, id);
                return (
                  <li key={id} className="flex flex-wrap justify-between gap-x-3">
                    <span>{courseName(id)}</span>
                    <span className={hint.missing ? "text-carrot" : "text-mute"}>
                      {[hint.term, hint.offering].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      {nothingOffered && result.stage === "advanced" && result.model !== "A5" && (
        <p className="text-mute mt-3 text-sm leading-relaxed">
          올해 열리지 않은 몰입형 PBL을 기다리기 어렵다면 교과목만으로 채우는 고급형 이수모델 5도 있어요.
        </p>
      )}
    </div>
  );
}

/** 신청 기간이 지났으면 "신청 가능"이라고 하지 않는다. */
const badgeLabel = (status: Status, open: boolean) => (status === "ready" && !open ? "조건 충족" : undefined);

function Card({ title, amount, status, open = true, children }: { title: string; amount: string; status: Status; open?: boolean; children: ReactNode }) {
  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold">{title}</h3>
          <p className="text-mute">{amount}</p>
        </div>
        <StatusBadge status={status} label={badgeLabel(status, open)} />
      </div>
      <div className="mt-4 leading-relaxed">{children}</div>
    </article>
  );
}

function CompletionCard({ result, title, amount, sources, profile, open }: { result: CompletionResult; title: string; amount: string; sources: string[]; profile: Profile; open: boolean }) {
  const others = result.readyTracks.filter((t) => t !== result.track);
  const maybe = result.checkTracks.filter((t) => t !== result.track);
  return (
    <Card title={title} amount={amount} status={result.status} open={open}>
      <p className="text-[1.05rem] font-semibold">{explain(result)}</p>
      {result.used.length > 0 && (
        <>
          <div className="mt-4">
            <RatioBar used={result.used} ratio={result.ratio} />
          </div>
          <ul className="mt-4 space-y-1 text-sm">
            {result.used.map((c) => (
              <li key={c.courseId} className="flex justify-between gap-3">
                <span>{courseName(c.courseId)}</span>
                <span className="text-mute tabular-nums">{formatTerm(c.term)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {result.reason === "recentRatio" && (
        <p className="bg-carrot-soft mt-4 rounded-xl p-3.5 text-sm">
          예전에 들은 과목 대신 2026년 이후에 들은 과목을 넣거나 몰입형 PBL을 더하면 비율이 올라가요. 몰입형은 3과목으로 쳐요.
        </p>
      )}
      <Missing result={result} />
      {(others.length > 0 || maybe.length > 0) && (
        <p className="text-mute mt-4 text-sm">
          {others.length > 0 && <>같은 과목으로 {others.map(trackName).join(", ")} 트랙도 신청할 수 있어요. </>}
          {maybe.length > 0 && <>{maybe.map(trackName).join(", ")} 트랙은 인정 여부를 확인해야 해요.</>}
        </p>
      )}
      <Questions ids={result.questions} profile={profile} />
      <SourceLinks ids={sources} className="border-line mt-5 border-t pt-4" />
    </Card>
  );
}

function StrategyCard({ j, profile, open }: { j: Judgement; profile: Profile; open: boolean }) {
  const mid = j.intermediate.status;
  const adv = j.advanced.status;
  const milestone = j.milestoneBootcamp.status === "ready" && (
    <p className="mt-4">4학년이고 이수 조건을 채웠으니 부트캠프 마일스톤도 {open ? "함께 신청하세요." : "신청할 수 있는 조건이에요."}</p>
  );
  let body: ReactNode = null;
  if (j.strategy.mustChoose)
    body = (
      <>
        <p>두 단계 조건을 모두 채웠어요. {open ? "이번 학기에는" : "한 학기에"} 하나만 신청할 수 있어요.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="border-nori bg-danmuji-soft rounded-xl border-2 p-4">
            <h3 className="font-extrabold">고급형 신청</h3>
            <p className="my-1 text-2xl font-extrabold">최대 100만 원</p>
            <p className="text-sm">대신 중급형(최대 50만 원)은 앞으로 받을 수 없어요.</p>
          </div>
          <div className="border-line rounded-xl border-2 p-4">
            <h3 className="font-extrabold">중급형 먼저</h3>
            <p className="my-1 text-2xl font-extrabold">최대 50만 원</p>
            <p className="text-sm">
              고급형은 다음에 노릴 수 있지만 2년 연속 신청 불가 규칙이 걸릴 수 있어 확인이 필요해요.
            </p>
          </div>
        </div>
        <p className="mt-4 font-bold">이번이 마지막 학기라면 고급형이 안전해요.</p>
        <Questions ids={["two-year-rule"]} profile={profile} />
      </>
    );
  else if (mid === "ready")
    body = (
      <p>
        {open ? "이번에는 중급형을 신청하세요." : "중급형을 신청할 수 있는 조건이에요."}{" "}
        {adv === "short" &&
          (j.advanced.reason === "recentRatio"
            ? "고급형은 과목 수를 채웠지만 2026년 이후 과목이 더 필요해요."
            : `고급형까지는 ${trackName(j.advanced.track)} 트랙 기준 ${j.advanced.missingCount}과목이 남았어요.${j.advanced.questions.length ? " 이 계산에는 담당자에게 확인할 규칙이 하나 이상 걸려 있어요." : ""}`)}{" "}
        중급형을 받은 뒤 고급형을 받는 건 돼요.
      </p>
    );
  else if (adv === "ready")
    body = <p>{open ? "이번에는 고급형을 신청하세요." : "고급형을 신청할 수 있는 조건이에요."} 고급형을 받으면 중급형은 앞으로 받을 수 없어요.</p>;
  else if (mid === "check" || adv === "check")
    body = <p>과목은 채웠지만 규칙을 확인해야 해요. 아래 카드에 있는 문의 초안을 담당자에게 보내고 답을 받은 뒤 신청하세요.</p>;
  if (!body && !milestone) return null;
  return (
    <section className="card mt-6" aria-labelledby="strategy-title">
      <h2 id="strategy-title" className="mb-2 text-xl font-extrabold">
        {open ? "이렇게 신청하세요" : "다음 신청 때 참고하세요"}
      </h2>
      <div className="leading-relaxed">
        {body}
        {milestone}
      </div>
    </section>
  );
}

function Headline({ j, today }: { j: Judgement; today: string }) {
  const phase = completionPhase(today);
  const open = phase === "apply" || phase === "before";
  if (!open)
    return (
      <>
        <p className="font-bold">{phase === "supplement" ? "신규 신청은 끝났고 서류 보완 기간이에요." : "이번 신청은 끝났어요."}</p>
        <h1 className="font-display mt-2 text-3xl leading-tight sm:text-5xl">
          {j.maxNow > 0 ? <>조건으로는 <span className="whitespace-nowrap">최대 {won(j.maxNow)}</span>까지예요</> : "아직 채운 조건이 없어요"}
        </h1>
        <p className="mt-3 leading-relaxed">
          {phase === "closed"
            ? "다음 신청 때 필요한 것을 아래에서 미리 확인하세요. 새 공지에서 기준 연도와 금액이 바뀔 수 있어요."
            : "이미 신청했다면 1월 6일부터 10일까지 서류를 보완하세요."}
        </p>
      </>
    );
  return (
    <>
      <h1 className="font-display text-3xl leading-tight sm:text-5xl">
        {j.maxNow > 0 ? (
          <>
            지금 신청할 수 있는 장학금은
            <br />
            <span className="text-danmuji">최대 {won(j.maxNow)}</span>이에요
          </>
        ) : (
          <>지금 바로 신청할 수 있는 장학금은 없어요</>
        )}
      </h1>
      <p className="mt-3 leading-relaxed">
        {j.maxIfConfirmed > j.maxNow && <>담당자 확인이 끝나면 최대 {won(j.maxIfConfirmed)}까지 늘 수 있어요. </>}
        {j.maxNow > 0
          ? (j.milestoneBootcamp.status === "ready" && [j.intermediate, j.advanced].some((r) => r.status === "ready")
              ? "이수 장학금 한 단계와 마일스톤을 더한 값이에요. "
              : "") + "실제 금액은 성적과 선발 결과에 따라 달라져요."
          : "무엇이 모자란지, 어떻게 채우는지 아래 카드에 나와요."}
      </p>
      {j.maxNow > 0 && <p className="mt-3 font-bold">신청 마감은 {formatDate(scholarshipById.get("completion-advanced")!.applyUntil!)}이에요.</p>}
    </>
  );
}

export function ResultView() {
  const param = useSearchParams().get("example");
  const hydrated = useHydrated();
  const { today } = useToday();
  const { profile, example } = useProfile(param);
  useEffect(() => {
    if (param && example) exampleStore.set(example.id);
  }, [param, example]);

  if (!hydrated || !today) return <div className="bg-nori h-64 rounded-3xl" aria-hidden />;
  if (!profile)
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <Image src="/mascot-question.webp" alt="" width={640} height={620} className="mx-auto w-44" />
        <h1 className="mt-6 text-2xl font-extrabold">아직 입력한 내용이 없어요</h1>
        <p className="text-mute mt-2">학과와 학년, 들은 과목을 고르면 결과가 나와요.</p>
        <Link href="/check" className="btn btn-dark mt-6">
          입력하러 가기
        </Link>
      </div>
    );

  const j = judge(profile);
  const phase = completionPhase(today);
  const open = phase === "apply" || phase === "before";
  const s = (id: "completion-intermediate" | "completion-advanced" | "milestone-bootcamp" | "milestone-sw") => scholarshipById.get(id)!;
  const cards = [
    <CompletionCard key="adv" result={j.advanced} title="고급형 이수 장학금" amount="최대 100만 원" sources={["notice-completion", "guide-advanced"]} profile={profile} open={open} />,
    <CompletionCard key="mid" result={j.intermediate} title="중급형 이수 장학금" amount="최대 50만 원" sources={["notice-completion", "guide-intermediate"]} profile={profile} open={open} />,
  ];
  // 신청할 수 있는 것, 그다음은 덜 모자란 것을 먼저 보여 준다.
  const rank = (r: CompletionResult) => ["ready", "check", "short", "collecting", "not_target"].indexOf(r.status) * 100 + r.missingCount;
  if (rank(j.intermediate) < rank(j.advanced)) cards.reverse();

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>
          {example && <strong className="bg-sea-soft text-sea mr-2 rounded-md px-2 py-1">예시 학생</strong>}
          {example ? example.title : `${departmentById.get(profile.department)!.short} ${profile.grade}학년, 과목 ${profile.courses.length}개`}
        </p>
        <Link href="/check" className="link inline-flex min-h-11 items-center font-bold">
          {example ? "내 과목 입력하기" : "입력 고치기"}
        </Link>
      </div>

      <section className="bg-nori text-rice relative overflow-hidden rounded-3xl px-5 py-8 sm:px-10 sm:py-12">
        <div className="relative z-10 max-w-[38rem]">
          <Headline j={j} today={today} />
        </div>
        <Image
          src={j.maxNow > 0 ? "/mascot-envelope.webp" : "/mascot-checklist.webp"}
          alt=""
          width={600}
          height={640}
          className="absolute right-8 bottom-6 hidden w-44 lg:block"
        />
      </section>

      <StrategyCard j={j} profile={profile} open={open} />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {j.maxNow > 0 && (
          <Link href="/checklist" className="btn btn-yellow flex-1">
            서류 챙기기
          </Link>
        )}
        <Link href="/ask?from=result" className={`btn flex-1 ${j.maxNow > 0 ? "btn-line" : "btn-yellow"}`}>
          이 결과로 질문하기
        </Link>
        {j.maxNow === 0 && (
          <Link href="/check" className="btn btn-line flex-1">
            과목 바꿔 보기
          </Link>
        )}
      </div>

      <a href="#tracks" className="link mt-4 inline-flex min-h-11 items-center font-bold">
        트랙별로 초급·중급·고급을 얼마나 채웠는지 보기
      </a>

      <h2 className="mt-8 mb-4 text-xl font-extrabold">장학금별 결과</h2>
      <TermHelp ids={["stage", "track", "model", "ratio", "immersion", "milestone"]} summary="이수모델, 50% 규칙이 뭐예요?" className="mb-4" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {cards}
        <Card title="부트캠프 마일스톤 장학금" amount="S 50만 원 · A 30만 원 · B 20만 원" status={j.milestoneBootcamp.status} open={milestoneOpen(today)}>
          <p className="text-[1.05rem] font-semibold">
            {j.milestoneBootcamp.reason === "grade"
              ? "4학년만 신청할 수 있어요."
              : j.milestoneBootcamp.reason === "needs_completion"
                ? "초급형, 중급형, 고급형 중 하나라도 이수해야 신청할 수 있어요."
                : milestoneOpen(today)
                  ? `4학년이고 이수 조건을 채웠어요. ${formatDate(s("milestone-bootcamp").applyUntil!)}까지 활동과 증빙을 올리세요.`
                  : "조건은 맞지만 이번 신청은 끝났어요."}
          </p>
          <Link href="/milestone#bootcamp-milestone" className="btn btn-line btn-sm mt-4">
            활동 점수 계산하기
          </Link>
          <SourceLinks ids={s("milestone-bootcamp").sources} className="border-line mt-5 border-t pt-4" />
        </Card>
        <Card title="SW중심대학 마일스톤 장학금" amount="금액은 아직 공지되지 않았어요" status={j.milestoneSw.status}>
          <p className="text-[1.05rem] font-semibold">
            {j.milestoneSw.status === "collecting"
              ? "2026년 9월부터 2027년 8월까지 활동을 쌓는 기간이에요. 신청 시기는 공지를 기다려야 해요."
              : "정보컴퓨터공학부와 데이터사이언스전공 학생만 대상이에요."}
          </p>
          {j.milestoneSw.status === "collecting" && (
            <Link href="/milestone#sw-milestone" className="btn btn-line btn-sm mt-4">
              등급 조건과 활동 기록 보기
            </Link>
          )}
          <SourceLinks ids={s("milestone-sw").sources} className="border-line mt-5 border-t pt-4" />
        </Card>
      </div>

      <section className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-extrabold">초급형 이수</h3>
            <StatusBadge status={j.basic.status} label={badgeLabel(j.basic.status, today <= [...rules.basicCertificate.applyUntil].sort()[1])} />
          </div>
          <p className="mt-3 leading-relaxed">
            {explain(j.basic)} 장학금은 없지만 이수하면 마일스톤 신청 자격에 들어가요.
          </p>
          {j.basic.model && j.basic.status === "ready" && <p className="text-mute mt-1 text-sm">{modelName(j.basic.model)}</p>}
          <SourceLinks ids={["notice-completion", "guide-basic"]} className="border-line mt-5 border-t pt-4" />
        </div>
        <div className="card">
          <h3 className="text-lg font-extrabold">다른 장학금도 받는다면</h3>
          <ul className="mt-3 space-y-3 leading-relaxed">
            <li>국가장학금은 함께 받을 수 있을 것으로 보여요. 부트캠프 공지에는 이 내용이 없어서 본인에게 적용되는지는 확인이 필요해요.</li>
            <li>생활지원형 학업장려금이나 국립대학 육성사업 장려금을 받을 예정이라면 신청 전에 담당자에게 물어보세요.</li>
          </ul>
          <Questions ids={["overlap-other"]} profile={profile} />
        </div>
      </section>
      <TrackProgress profile={profile} />
      <p className="text-mute mt-8 text-sm">규칙 기준일 {rules.asOf}. 공지가 바뀌면 결과도 달라질 수 있어요.</p>
    </>
  );
}
