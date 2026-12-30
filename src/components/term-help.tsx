import Link from "next/link";
import { Disclosure } from "@/components/ui";
import { termById } from "@/lib/glossary";

export function TermList({ ids }: { ids: string[] }) {
  return (
    <dl className="space-y-3 leading-relaxed">
      {ids.map((id) => {
        const t = termById.get(id)!;
        return (
          <div key={id}>
            <dt className="font-bold">{t.word}</dt>
            <dd className="text-mute text-[0.95rem]">{t.meaning}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** 화면에 나오는 어려운 말을 그 자리에서 펼쳐 볼 수 있게 한다. */
export function TermHelp({ ids, summary = "어려운 말 풀이", className = "" }: { ids: string[]; summary?: string; className?: string }) {
  return (
    <Disclosure summary={summary} className={`bg-sea-soft rounded-xl px-4 ${className}`}>
      <TermList ids={ids} />
      <Link href="/guide#terms" className="link mt-2 inline-flex min-h-11 items-center text-sm font-bold">
        다른 말도 보기
      </Link>
    </Disclosure>
  );
}
