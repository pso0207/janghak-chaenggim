import Image from "next/image";
import Link from "next/link";
import { DeadlineList } from "@/components/deadline-list";
import { examples } from "@/lib/examples";

export default function Home() {
  return (
    <>
      <section className="bg-danmuji relative -mx-4 -mt-7 overflow-hidden px-5 pt-9 pb-8 sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-12 sm:py-14">
        <div className="relative z-10 max-w-[34rem]">
          <h1 className="font-display text-[2.35rem] leading-[1.18] sm:text-6xl">
            부트캠프 장학금,
            <br />
            빠짐없이 챙겨요
          </h1>
          <p className="mt-4 max-w-[13.5rem] leading-relaxed sm:max-w-none sm:text-lg">
            학과와 학년, 들은 과목을 고르면 받을 수 있는 장학금과 모자란 조건을 공식 공지에서 찾아 알려 줘요.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/check" className="btn btn-dark min-h-14 text-lg">
              내 장학금 확인하기
            </Link>
            <Link href="/ask" className="btn btn-line min-h-14 text-lg">
              질문하기
            </Link>
          </div>
        </div>
        <Image
          src="/mascot-envelope.webp"
          alt=""
          width={629}
          height={640}
          priority
          className="absolute top-[8.6rem] -right-3 w-28 sm:top-auto sm:right-8 sm:bottom-8 sm:w-72"
        />
      </section>

      <Link
        href="/guide"
        className="border-line hover:border-nori mt-6 flex items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-4 transition-colors"
      >
        <span>
          <span className="block font-bold">부트캠프 장학금이 처음이라면</span>
          <span className="text-mute text-sm">쓰는 방법과 장학금 종류, 어려운 말을 쉽게 풀어 뒀어요.</span>
        </span>
        <svg viewBox="0 0 12 12" className="size-3.5 shrink-0" aria-hidden>
          <path d="M4 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </Link>

      <div className="mt-11 grid gap-11 md:grid-cols-2 md:gap-12">
        <section aria-labelledby="deadline-title">
          <h2 id="deadline-title" className="mb-3 text-xl font-extrabold">
            다가오는 마감
          </h2>
          <DeadlineList limit={3} />
          <Link href="/checklist" className="btn btn-line btn-sm mt-4">
            서류까지 한 번에 보기
          </Link>
        </section>

        <section aria-labelledby="example-title">
          <h2 id="example-title" className="text-xl font-extrabold">
            예시 학생으로 보기
          </h2>
          <p className="text-mute mt-1 mb-3 text-sm">과목을 입력하지 않아도 결과 화면을 바로 볼 수 있어요.</p>
          <ul className="space-y-3">
            {examples.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/result?example=${e.id}`}
                  className="border-line hover:border-nori flex items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-4 transition-colors"
                >
                  <span>
                    <span className="block font-bold">{e.title}</span>
                    <span className="text-mute text-sm">{e.hint}</span>
                  </span>
                  <svg viewBox="0 0 12 12" className="size-3.5 shrink-0" aria-hidden>
                    <path d="M4 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
