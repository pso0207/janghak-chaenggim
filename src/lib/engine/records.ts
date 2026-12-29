import { rules } from "@/lib/data";
import { mergeActivities, scoreMilestone, type Activity, type ProgramId } from "./milestone";

export const RECORD_STAGES = ["plan", "done", "ready", "registered", "approved"] as const;
export type RecordStage = (typeof RECORD_STAGES)[number];
export type MilestoneRecord = {
  id: string;
  program: ProgramId;
  item: string;
  option: string;
  count: number;
  /** 활동한 달. 2026-11 꼴 */
  month: string;
  title: string;
  stage: RecordStage;
};

/** 인정 기간이 공지되지 않은 프로그램은 거르지 않는다. */
export function inPeriod(program: ProgramId, month: string): boolean {
  const period = rules.milestones[program].period;
  return !period || (month >= period[0] && month <= period[1]);
}

/** 인정 기간 안의 기록 가운데 주어진 단계까지 온 것만 활동으로 바꾼다. */
export function toActivities(program: ProgramId, records: MilestoneRecord[], from: RecordStage = "plan"): Activity[] {
  const min = RECORD_STAGES.indexOf(from);
  return mergeActivities(
    records
      .filter((r) => r.program === program && inPeriod(program, r.month) && RECORD_STAGES.indexOf(r.stage) >= min)
      .map(({ item, option, count }) => ({ item, option, count })),
  );
}

/** 승인된 것, 등록한 것, 이미 한 것, 계획까지 넣은 것의 점수를 따로 낸다. */
export function summarizeRecords(program: ProgramId, records: MilestoneRecord[]) {
  const at = (from: RecordStage) => scoreMilestone(program, toActivities(program, records, from));
  return {
    approved: at("approved"),
    registered: at("registered"),
    done: at("done"),
    all: at("plan"),
    outside: records.filter((r) => r.program === program && !inPeriod(program, r.month)).length,
  };
}
