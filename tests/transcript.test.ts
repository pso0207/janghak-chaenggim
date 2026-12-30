import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { courseById, rules } from "@/lib/data";
import { documentLines } from "@/lib/transcript/pdf";
import { parseTranscript, termsIn } from "@/lib/transcript/parse";

const read = async (path: string) => {
  const data = new Uint8Array(await readFile(new URL(path, import.meta.url)));
  const lines = await documentLines(await getDocument({ data, verbosity: 0 }).promise);
  const { courses, departments } = parseTranscript(lines);
  return { departments, courses: Object.fromEntries(courses.map((c) => [c.courseId, c.note ? `${c.term} ${c.note}` : c.term])) };
};
const from = (text: string) => Object.fromEntries(parseTranscript(text.split("\n")).courses.map((c) => [c.courseId, c.note ? `${c.term} ${c.note}` : c.term]));

describe("가상 성적표 PDF", () => {
  it("한 단짜리 표", async () => {
    expect(await read("../public/sample-transcript.pdf")).toEqual({
      departments: ["cse"],
      courses: {
        "embedded-system": "2025-1", "data-mining": "2025-1 failed", "intro-ai": "2025-2", "computer-network": "2025-2",
        "information-security": "2025-2 similar", "computer-algorithm": "2026-1", "cloud-computing": "2026-1",
        "ai-sprint": "2026-여름", "intelligent-iot-platform": "2026-2",
      },
    });
  });
  it("두 단으로 나뉘고 학기가 다음 단으로 이어지는 표", async () => {
    expect(await read("./fixtures/two-columns.pdf")).toEqual({
      departments: ["ie"],
      courses: {
        "manufacturing-engineering": "2024-1", "industrial-data-science": "2024-2", "operations-management": "2024-2",
        "intro-ai": "2025-2", "deep-learning": "2026-1", "data-mining": "2026-1", "ai-sprint": "2026-여름",
        "quality-management": "2026-2", "smart-manufacturing": "2026-2",
      },
    });
  });
  it("연도와 학기가 다른 칸에 있고 이름을 조금 다르게 적은 표", async () => {
    expect(await read("./fixtures/split-term.pdf")).toEqual({
      departments: ["cse"],
      courses: {
        "machine-learning": "2025-2", "deep-learning-programming": "2026-1", "deep-learning-pbl": "2026-여름",
        "quantum-computing": "2026-2", "gen-ai-pbl": "2026-겨울",
      },
    });
  });
});

describe("붙여 넣은 성적", () => {
  it("모든 과목의 정식 이름을 그 과목으로만 읽는다", () => {
    for (const c of rules.courses) expect(Object.keys(from(`2026학년도 여름계절\n${c.name} 3 A+`)), c.name).toEqual([c.id]);
    for (const [alias, id] of Object.entries(rules.courseAliases)) expect(Object.keys(from(`2026학년도 여름계절\n${alias}\t3`)), alias).toEqual([id]);
  });
  it("이름이 겹치는 과목을 헷갈리지 않고, 똑같지 않으면 학생에게 묻는다", () => {
    expect(from("2026-1\t딥러닝\t3\n2026-1\t멀티모달 딥러닝\t3")).toEqual({ "deep-learning": "2026-1", "multimodal-learning": "2026-1" });
    expect(from("2026-1\t고급 딥러닝\t3")).toEqual({ "deep-learning": "2026-1 similar" });
    expect(from("2026-1 전공선택 CB101 딥러닝 3 A+")).toEqual({ "deep-learning": "2026-1" });
  });
  it("학기를 알 수 없으면 비워 둔다", () => {
    expect(from("컴퓨터알고리즘 3")).toEqual({ "computer-algorithm": "" });
    // PBL은 정규학기에 열리지 않는다.
    expect(from("2026학년도 1학기\nAI 스프린트 PBL")).toEqual({ "ai-sprint": "" });
    // 두 학기가 나란히 있으면 어느 쪽인지 정하지 않는다.
    expect(from("2025학년도 1학기\t2025학년도 2학기\n컴퓨터알고리즘\t머신러닝")).toEqual({ "computer-algorithm": "", "machine-learning": "" });
  });
  it("다시 들은 과목은 통과한 최근 학기를 쓴다", () => {
    expect(from("2025-1\t머신러닝\t3\tC0\n2026-1\t머신러닝\t3\tA0")).toEqual({ "machine-learning": "2026-1" });
    expect(from("2025-1\t머신러닝\t3\tA0\n2026-1\t머신러닝\t3\tF")).toEqual({ "machine-learning": "2025-1" });
  });
  it("날짜를 학기로 읽지 않는다", () => {
    for (const s of ["발급일 2025-1-06", "2025. 1. 6.", "2026.12.30", "2003-1-02", "2025년 1월"]) expect(termsIn(s), s).toEqual([]);
    for (const [s, t] of [["2025학년도 제2학기", "2025-2"], ["2026 여름계절", "2026-여름"], ["2025-2", "2025-2"], ["2026학년도 동계계절수업", "2026-겨울"]]) expect(termsIn(s), s).toEqual([t]);
  });
  it("이름, 학번, 성적은 결과에 남기지 않는다", () => {
    const out = JSON.stringify(parseTranscript(["성명 김밥이 학번 202400000", "2026-1\t딥러닝\t3\tA+"]));
    for (const s of ["김밥이", "202400000", "A+"]) expect(out).not.toContain(s);
    expect(courseById.has("deep-learning")).toBe(true);
  });
});
