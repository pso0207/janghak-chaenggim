import { courseName } from "@/lib/data";
import { isRecent, weightOf, type TakenCourse } from "@/lib/engine/completion";

/**
 * 50% 규칙을 김밥 한 줄처럼 보여 준다. 한 칸이 환산 1과목이고 몰입형은 세 칸을 차지한다.
 * 노란 칸이 가운데 선까지 닿으면 통과다.
 */
export function RatioBar({ used, ratio }: { used: TakenCourse[]; ratio: { recent: number; total: number } }) {
  const sorted = [...used].sort((a, b) => Number(isRecent(b.term)) - Number(isRecent(a.term)));
  const pass = ratio.recent / ratio.total >= 0.5;
  return (
    <figure className="max-w-[26rem]">
      <div
        role="img"
        aria-label={`환산 ${ratio.total}과목 중 2026년 이후 ${ratio.recent}과목. 50% 규칙 ${pass ? "통과" : "미달"}`}
        className="relative pt-6"
      >
        <span className="text-mute absolute top-0 left-1/2 -translate-x-1/2 text-xs font-bold">50% 선</span>
        <div className="border-nori flex h-11 overflow-hidden rounded-full border-[3px]">
          {sorted.map((c) => (
            <div
              key={c.courseId}
              title={courseName(c.courseId)}
              style={{ flexGrow: weightOf(c.courseId), flexBasis: 0 }}
              className="border-nori flex border-r-[3px] last:border-r-0"
            >
              {Array.from({ length: weightOf(c.courseId) }, (_, i) => (
                <span
                  key={i}
                  className={`border-nori/35 flex-1 border-r border-dashed last:border-r-0 ${isRecent(c.term) ? "bg-danmuji" : "hatch"}`}
                />
              ))}
            </div>
          ))}
        </div>
        <span className="bg-carrot absolute top-5 -bottom-1 left-1/2 w-[3px] -translate-x-1/2 rounded" aria-hidden />
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="text-mute w-full">노란 칸이 가운데 선까지 오면 통과예요.</span>
        <span className="flex items-center gap-1.5">
          <i className="border-nori bg-danmuji size-3.5 rounded-sm border-[1.5px]" aria-hidden /> 2026년 이후 {ratio.recent}과목
        </span>
        <span className="flex items-center gap-1.5">
          <i className="border-nori hatch size-3.5 rounded-sm border-[1.5px]" aria-hidden /> 그전 {ratio.total - ratio.recent}과목
        </span>
        <strong className={pass ? "text-spinach" : "text-carrot"}>{pass ? "50% 규칙 통과" : "50% 규칙 미달"}</strong>
      </figcaption>
    </figure>
  );
}
