import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { trackProgress, type Profile } from "@/lib/engine/completion";
import { judge } from "@/lib/engine/strategy";

const stage = (p: Profile, track: string, s: string) => trackProgress(p).find((t) => t.track === track)!.stages.find((x) => x.stage === s)!.models;
const profile = (courses: Profile["courses"], department: Profile["department"] = "cse"): Profile => ({ department, grade: 3, courses });

describe("트랙별 이수 현황", () => {
  it("판정 결과와 같은 이수모델, 같은 상태를 보여 준다", () => {
    for (const e of examples) {
      const j = judge(e.profile);
      for (const r of [j.basic, j.intermediate, j.advanced]) {
        const best = stage(e.profile, r.track, r.stage)[0];
        expect(best, `${e.id} ${r.stage}`).toMatchObject({ model: r.model, status: r.courseStatus, missingCount: r.missingCount, done: r.used.length });
      }
    }
  });
  it("아무것도 듣지 않았으면 모두 0이고 그 트랙에 없는 단계는 비어 있다", () => {
    const all = trackProgress(profile([]));
    expect(all.map((t) => t.track)).toEqual(["cloud", "physical", "gen", "xr", "security", "fusion"]);
    expect(all.flatMap((t) => t.stages.flatMap((s) => s.models)).every((m) => m.done === 0 && m.status === "short")).toBe(true);
    expect(stage(profile([], "ds"), "fusion", "advanced")).toEqual([]);
  });
  it("필수 과목이 빠지면 다른 과목을 더 들어도 그 칸은 비어 있다", () => {
    const p = profile(["computer-algorithm", "machine-learning", "data-mining"].map((courseId) => ({ courseId, term: "2026-1" })));
    expect(stage(p, "cloud", "intermediate").find((m) => m.model === "I1")).toMatchObject({ done: 2, total: 3, missing: ["AI 스프린트 PBL"] });
  });
  it("과목 수를 채워도 50% 규칙에 못 미치면 채웠다고 하지 않는다", () => {
    const c02 = examples.find((e) => e.id === "C02")!.profile;
    expect(stage(c02, "cloud", "intermediate").find((m) => m.model === "I1")).toMatchObject({ done: 3, total: 3, status: "short", reason: "recentRatio" });
  });
});
