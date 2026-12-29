import { describe, expect, it } from "vitest";
import cases from "./cases.json";
import { josa } from "@/lib/agent/describe";
import { judge } from "@/lib/engine/strategy";
import { nextSteps, overlapNotes, scoreMilestone, type ProgramId } from "@/lib/engine/milestone";
import { summarizeRecords, type MilestoneRecord } from "@/lib/engine/records";
import type { Profile } from "@/lib/engine/completion";
import { buildIcs, completionPhase, daysUntil, deadlines, isCertificateValid, todayInSeoul } from "@/lib/engine/deadlines";

describe("이수·신청 판정", () => {
  for (const c of cases.judgement) {
    it(`${c.id} ${c.title}`, () => {
      expect(judge(c.profile as Profile)).toMatchObject(c.expect);
    });
  }
});

describe("마일스톤 점수", () => {
  for (const c of cases.milestone) {
    it(`${c.id} ${c.title}`, () => {
      expect(scoreMilestone(c.program as ProgramId, c.activities)).toMatchObject(c.expect);
    });
  }
});

describe("마일스톤 다음 활동", () => {
  const step = (steps: ReturnType<typeof nextSteps>, id: string) => steps.find((s) => s.item.id === id);
  it("등급 필수 활동을 먼저, 하던 활동을 그다음에 보여 준다", () => {
    const steps = nextSteps("sw", [
      { item: "topcit", option: "lv2", count: 1 },
      { item: "win", option: "win", count: 1 },
    ]);
    expect(steps.slice(0, 3).map((s) => s.item.id).sort()).toEqual(["industry", "intern", "pcc"]);
    // 수준2에서 수준3으로 올리면 50점이 아니라 30점이 는다.
    expect(step(steps, "topcit")).toMatchObject({ group: "started", room: 30, options: [{ name: "수준3 이상", gain: 30 }] });
    expect(step(steps, "win")).toMatchObject({ group: "started", room: 40 });
  });
  it("한도를 채운 항목은 권하지 않는다", () => {
    const steps = nextSteps("bootcamp", [
      { item: "contest", option: "win", count: 2 },
      { item: "jobseek", option: "apply", count: 10 },
    ]);
    expect(step(steps, "contest")).toBeUndefined();
    expect(step(steps, "jobseek")).toMatchObject({ room: 50, options: [{ name: "서류 합격 또는 2차 전형 참여", gain: 50 }] });
  });
  it("오픈소스 대회와 참여 점수를 함께 넣으면 알린다", () => {
    const dev = { item: "ossdev", option: "ossdev", count: 1 };
    expect(overlapNotes("sw", [dev, { item: "win", option: "win", count: 1 }])).toHaveLength(0);
    expect(overlapNotes("sw", [dev, { item: "join", option: "join", count: 1 }])).toHaveLength(1);
  });
});

describe("활동 기록장", () => {
  const record = (r: Partial<MilestoneRecord>): MilestoneRecord => ({
    id: "x", program: "sw", item: "join", option: "join", count: 1, month: "2026-10", title: "", stage: "done", ...r,
  });
  it("인정 기간 앞뒤 달은 점수에서 뺀다", () => {
    const s = summarizeRecords("sw", ["2026-08", "2026-09", "2027-08", "2027-09"].map((month) => record({ month })));
    expect(s.done.base).toBe(40);
    expect(s.outside).toBe(2);
  });
  it("진행 상태마다 점수를 따로 낸다", () => {
    const s = summarizeRecords("sw", (["plan", "done", "ready", "registered", "approved"] as const).map((stage) => record({ stage })));
    expect([s.approved, s.registered, s.done, s.all].map((x) => x.base)).toEqual([20, 40, 80, 100]);
  });
  it("나눠 적은 같은 활동에도 횟수 한도를 한 번만 적용한다", () => {
    const two = [1, 2].map(() => record({ program: "bootcamp", item: "contest", count: 2 }));
    expect(summarizeRecords("bootcamp", two).done.base).toBe(90);
  });
  it("계획만 세운 필수 활동은 했다고 치지 않는다", () => {
    const s = summarizeRecords("sw", [record({ item: "pcc", option: "lv3", stage: "plan" }), record({ item: "topcit", option: "lv3" })]);
    expect(s.done).toMatchObject({ tierCount: 1, maxTier: null });
    expect(s.all).toMatchObject({ tierCount: 2, maxTier: "B" });
  });
});

it("숫자 뒤 조사를 읽는 소리에 맞춘다", () => {
  expect(["이수모델 5", "이수모델 1", "장학금", "AI"].map((w) => josa(w, "을/를"))).toEqual(["이수모델 5를", "이수모델 1을", "장학금을", "AI를"]);
});

describe("마감", () => {
  it("한국 시간으로 날짜를 센다", () => {
    expect(todayInSeoul(new Date("2026-12-31T15:30:00Z"))).toBe("2027-01-01");
    expect(daysUntil("2026-12-31", "2026-12-29")).toBe(2);
  });
  it("신청 단계를 날짜로 가른다", () => {
    expect(["2026-12-29", "2027-01-03", "2027-01-06", "2027-01-11"].map(completionPhase)).toEqual([
      "apply",
      "waiting",
      "supplement",
      "closed",
    ]);
  });
  it("성적증명서는 1월 6일 발급분부터 인정한다", () => {
    expect(isCertificateValid("2027-01-05")).toBe(false);
    expect(isCertificateValid("2027-01-06")).toBe(true);
  });
  it("캘린더 파일에 3일 전, 1일 전 알림이 들어간다", () => {
    const ics = buildIcs(deadlines);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(deadlines.length);
    expect(ics).toContain("TRIGGER:-P2DT15H");
    expect(ics).toContain("TRIGGER:-P0DT15H");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
