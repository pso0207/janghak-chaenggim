import { describe, expect, it } from "vitest";
import cases from "./cases.json";
import { examples } from "@/lib/examples";
import { demoNotices } from "@/lib/notice/demo";
import { acceptChanges, compareByRules } from "@/lib/notice/fields";

const pairs = (text: string) => Object.fromEntries(compareByRules(text).map((c) => [c.path, c.newValue]));

describe("공지 비교", () => {
  it("이수 공지에서 바뀐 값만 찾는다", () => {
    expect(pairs(demoNotices[0].text)).toEqual({
      "scholarships.completion-advanced.maxAmount": "1200000",
      "scholarships.completion.applyUntil": "2027-12-24",
      "scholarships.completion.supplementUntil": "2028-01-12",
      "completion.gradeFixedOn": "2028-01-05",
      "completion.recentRatio": "60",
      "completion.recentFromYear": "2027",
    });
  });
  it("마일스톤 공지에서 바뀐 값만 찾는다", () => {
    expect(pairs(demoNotices[1].text)).toEqual({
      "scholarships.milestone-bootcamp.applyUntil": "2027-12-20",
      "milestoneAward.tiers.S.amount": "700000",
      "milestoneAward.tiers.S.seats": "5",
      "milestoneAward.tiers.A.seats": "15",
    });
  });
  it("공지에 없는 인용문, 모르는 자리, 그대로인 값은 버린다", () => {
    const notice = "고급형은 최대 120만 원입니다.";
    const path = "scholarships.completion-advanced.maxAmount";
    expect(
      acceptChanges(notice, [
        { path, newValue: "1300000", quote: "고급형은 최대 130만 원입니다." },
        { path: "contacts.core.phone", newValue: "1", quote: notice },
        { path, newValue: "1000000", quote: notice },
      ]),
    ).toEqual([]);
    expect(acceptChanges(notice, [{ path, newValue: "1200000", quote: notice }])).toHaveLength(1);
  });
});

it("예시 학생은 시험 사례와 값이 같다", () => {
  for (const e of examples) expect(cases.judgement.find((c) => c.id === e.id)?.profile).toEqual(e.profile);
});
