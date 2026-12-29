import type { Profile } from "@/lib/engine/completion";

/** 첫 화면의 예시 학생. tests/cases.json의 같은 id와 값이 같아야 한다(시험에서 확인한다). */
export const examples: { id: string; title: string; hint: string; profile: Profile }[] = [
  {
    id: "C02",
    title: "2025년 과목 때문에 막힌 4학년",
    hint: "3과목을 다 들었는데 왜 안 될까요?",
    profile: {
      department: "cse",
      grade: 4,
      courses: [
        { courseId: "computer-algorithm", term: "2025-1" },
        { courseId: "data-mining", term: "2025-2" },
        { courseId: "ai-sprint", term: "2026-여름" },
      ],
    },
  },
  {
    id: "C03",
    title: "딥러닝 PBL만 들은 3학년",
    hint: "한 과목으로도 될까요?",
    profile: { department: "cse", grade: 3, courses: [{ courseId: "deep-learning-pbl", term: "2026-여름" }] },
  },
  {
    id: "C15",
    title: "중급형과 고급형을 모두 채운 4학년",
    hint: "무엇을 먼저 신청해야 할까요?",
    profile: {
      department: "cse",
      grade: 4,
      courses: [
        { courseId: "intro-ai", term: "2025-2" },
        { courseId: "computer-algorithm", term: "2026-1" },
        { courseId: "computer-network", term: "2025-2" },
        { courseId: "ai-sprint", term: "2026-여름" },
        { courseId: "embedded-system", term: "2025-1" },
        { courseId: "cloud-computing", term: "2026-1" },
        { courseId: "intelligent-iot-platform", term: "2026-2" },
      ],
    },
  },
];

export const exampleById = (id: string | null) => examples.find((e) => e.id === id) ?? null;
