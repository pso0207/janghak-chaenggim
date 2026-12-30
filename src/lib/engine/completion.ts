import { courseById, courseName, rules, trackById } from "@/lib/data";
import type { DepartmentId, LevelId, Rules, StageId } from "@/lib/data";

export type Status = "ready" | "check" | "short" | "not_target" | "collecting";
export type Reason =
  | "missing"
  | "recentRatio"
  | "grade"
  | "department"
  | "no_level"
  | "needs_completion"
  | null;

export type TakenCourse = { courseId: string; term: string };
export type Grade = 1 | 2 | 3 | 4;
export type Profile = { department: DepartmentId; grade: Grade; courses: TakenCourse[] };

/** 모자란 칸 하나. 무엇으로 채울 수 있는지 후보를 함께 준다. */
export type MissingSlot = { label: string; count: number; candidates: string[] };

export type CompletionResult = {
  stage: StageId;
  status: Status;
  reason: Reason;
  track: string;
  model: string;
  missing: string[];
  missingCount: number;
  readyTracks: string[];
  checkTracks: string[];
  questions: string[];
  ratio: { recent: number; total: number };
  /** 가장 좋은 후보에 쓴 과목 */
  used: TakenCourse[];
  missingSlots: MissingSlot[];
  /** 학년을 따지기 전 과목 조건만 본 상태 */
  courseStatus: Status;
};

type Model = Rules["models"][number];
type Track = Rules["tracks"][number];
type Candidate = Omit<CompletionResult, "stage" | "readyTracks" | "checkTracks" | "courseStatus">;

export const LEVEL_LABEL: Record<LevelId, string> = {
  basic: "초급 교과형",
  mid: "중급 교과형",
  adv: "고급 교과형",
  midImm: "중급 몰입형",
  advImm: "고급 몰입형",
};

export const termYear = (term: string) => Number(term.slice(0, 4));
export const isRecent = (term: string) => termYear(term) >= rules.completion.recentFromYear;
/** 50% 규칙에서 몰입형(PBL) 1과목은 3과목으로 센다. */
export const weightOf = (courseId: string) =>
  courseById.get(courseId)?.type === "immersion" ? rules.completion.immersionWeight : 1;

export function ratioOf(courses: TakenCourse[]) {
  let recent = 0;
  let total = 0;
  for (const c of courses) {
    const w = weightOf(c.courseId);
    total += w;
    if (isRecent(c.term)) recent += w;
  }
  return { recent, total };
}

function combinations<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const [head, ...rest] = items;
  return [...combinations(rest, size - 1).map((c) => [head, ...c]), ...combinations(rest, size)];
}

const levelCourses = (track: Track, level: LevelId) => track.courses.filter((c) => c.level === level);

/** 트랙에 편성된 과목이 모자라 애초에 채울 수 없는 모델은 건너뛴다. */
const isFeasible = (track: Track, model: Model) =>
  model.slots.every((s) => levelCourses(track, s.level).length >= s.count) &&
  (model.mustInclude ?? []).every((id) => track.courses.some((c) => c.courseId === id));

const isCoursePbl = (courseId: string, trackId: string) => {
  const c = courseById.get(courseId);
  return !!c?.coursePbl && (!c.coursePblTracks || c.coursePblTracks.includes(trackId));
};

function questionsFor(track: Track, model: Model, used: TakenCourse[]): string[] {
  const found = new Set<string>();
  for (const c of used) {
    const q = track.courses.find((t) => t.courseId === c.courseId)?.openQuestion;
    if (q) found.add(q);
    if (c.term === "2026-겨울") found.add("winter-grade-timing");
  }
  const has = (id: string) => used.some((c) => c.courseId === id);
  if (track.id === "cloud" && model.id === "I1" && !has("computer-algorithm")) found.add("cloud-m1-algorithm");
  if (track.id === "xr" && model.id === "B1" && !has("ai-programming")) found.add("xr-basic-course");
  if (model.requireCoursePbl) {
    const pbl = used.filter((c) => isCoursePbl(c.courseId, track.id));
    if (pbl.length > 0 && pbl.every((c) => c.courseId === "ai-sprint")) found.add("model5-pbl-sprint");
  }
  // 사업단 답을 받은 질문은 더 이상 걸지 않는다.
  return [...found].filter((id) => !rules.openQuestions.find((q) => q.id === id)?.answer);
}

/** 한 트랙, 한 모델에서 만들 수 있는 모든 조합 가운데 가장 좋은 것을 고른다. */
function evaluateModel(track: Track, model: Model, taken: TakenCourse[]): Candidate {
  const must = model.mustInclude ?? [];
  const perSlot = model.slots.map((slot) => {
    const pool = taken.filter((t) => track.courses.some((c) => c.courseId === t.courseId && c.level === slot.level));
    const requiredHere = must.filter((id) =>
      track.courses.some((c) => c.courseId === id && c.level === slot.level),
    );
    const lacking = requiredHere.filter((id) => !pool.some((t) => t.courseId === id));
    // 필수 과목이 빠지면 다른 과목을 아무리 들어도 그 칸은 비어 있다.
    const free = slot.count - lacking.length;
    const size = Math.min(free, pool.length);
    const picks = combinations(pool, size).filter((pick) =>
      requiredHere.every((id) => lacking.includes(id) || pick.some((t) => t.courseId === id)),
    );
    return { slot, lacking, picks, open: free - size };
  });

  let combos: TakenCourse[][] = [[]];
  for (const s of perSlot) combos = combos.flatMap((base) => s.picks.map((pick) => [...base, ...pick]));

  const evaluated = combos.map((used): Candidate => {
    const missingSlots: MissingSlot[] = [];
    for (const { slot, lacking, open } of perSlot) {
      for (const id of lacking) missingSlots.push({ label: courseName(id), count: 1, candidates: [id] });
      if (open > 0) {
        const candidates = levelCourses(track, slot.level)
          .map((c) => c.courseId)
          .filter((id) => !used.some((u) => u.courseId === id) && !lacking.includes(id));
        missingSlots.push({
          label: candidates.length === 1 ? courseName(candidates[0]) : `${LEVEL_LABEL[slot.level]} ${open}과목`,
          count: open,
          candidates,
        });
      }
    }
    if (model.requireCoursePbl && !used.some((c) => isCoursePbl(c.courseId, track.id))) {
      const candidates = levelCourses(track, "adv")
        .map((c) => c.courseId)
        .filter((id) => isCoursePbl(id, track.id));
      const openAdv = missingSlots.find((m) => m.candidates.some((id) => candidates.includes(id)));
      // 아직 고급 교과형 칸이 비어 있으면 그 칸을 PBL로 채우면 되므로 따로 세지 않는다.
      if (openAdv) openAdv.label += " (교과형 PBL 포함)";
      else missingSlots.push({ label: "교과형 PBL 1과목", count: 1, candidates });
    }
    const missingCount = missingSlots.reduce((n, m) => n + m.count, 0);
    const ratio = ratioOf(used);
    const passesRatio = ratio.total > 0 && ratio.recent / ratio.total >= rules.completion.recentRatio;
    const questions = questionsFor(track, model, used);
    const base = {
      track: track.id,
      model: model.id,
      missing: missingSlots.map((m) => m.label),
      missingCount,
      missingSlots,
      questions,
      ratio,
      used,
    };
    if (missingCount > 0) return { ...base, status: "short", reason: "missing" };
    if (!passesRatio) return { ...base, status: "short", reason: "recentRatio" };
    return { ...base, status: questions.length ? "check" : "ready", reason: null };
  });

  return evaluated.sort(compare)[0];
}

const RANK: Record<Status, number> = { ready: 0, check: 1, short: 2, collecting: 3, not_target: 4 };
const share = (c: Candidate) => (c.ratio.total ? c.ratio.recent / c.ratio.total : 0);

function compare(a: Candidate, b: Candidate) {
  return (
    RANK[a.status] - RANK[b.status] ||
    a.missingCount - b.missingCount ||
    // 부족한 수가 같으면 이미 더 많이 채운 쪽을 보여 준다.
    b.used.length - a.used.length ||
    a.questions.length - b.questions.length ||
    share(b) - share(a)
  );
}

/** 학년을 따지지 않고 트랙별 가장 좋은 후보를 구한다. */
export function evaluateTracks(profile: Profile, stage: StageId): Candidate[] {
  const department = rules.departments.find((d) => d.id === profile.department)!;
  return department.tracks.flatMap((id) => {
    return evaluateStage(trackById.get(id)!, stage, profile.courses).slice(0, 1);
  });
}

/** 한 트랙에서 한 단계를 채우는 이수모델을 좋은 순서로 준다. */
const evaluateStage = (track: Track, stage: StageId, courses: TakenCourse[]) =>
  rules.models
    .filter((m) => m.stage === stage && isFeasible(track, m))
    .map((m) => evaluateModel(track, m, courses))
    .sort(compare);

export type ModelProgress = Pick<Candidate, "model" | "status" | "reason" | "missing" | "missingCount" | "questions" | "ratio"> & {
  done: number;
  total: number;
};
/** 첫 번째 모델이 가장 가까운 길이다. 트랙에 그 단계가 없으면 models가 비어 있다. */
export type StageProgress = { stage: StageId; models: ModelProgress[] };
export type TrackProgress = { track: string; taken: number; stages: StageProgress[] };

/** 학과가 신청할 수 있는 트랙마다 세 단계를 얼마나 채웠는지 구한다. 학년은 따지지 않는다. */
export function trackProgress(profile: Profile): TrackProgress[] {
  const department = rules.departments.find((d) => d.id === profile.department)!;
  return department.tracks
    .map((id) => {
      const track = trackById.get(id)!;
      return {
        track: id,
        taken: profile.courses.filter((c) => track.courses.some((t) => t.courseId === c.courseId)).length,
        stages: (["basic", "intermediate", "advanced"] as const).map((stage) => ({
          stage,
          models: evaluateStage(track, stage, profile.courses).map(({ used, model, status, reason, missing, missingCount, questions, ratio }) => ({
            model, status, reason, missing, missingCount, questions, ratio,
            done: used.length,
            total: rules.models.find((m) => m.id === model)!.slots.reduce((n, s) => n + s.count, 0),
          })),
        })),
      };
    })
    .sort((a, b) => b.taken - a.taken);
}

export function judgeCompletion(profile: Profile, stage: StageId): CompletionResult {
  const byTrack = evaluateTracks(profile, stage);
  if (byTrack.length === 0) {
    return {
      stage,
      status: "not_target",
      reason: "no_level",
      track: "",
      model: "",
      missing: [],
      missingCount: 0,
      missingSlots: [],
      readyTracks: [],
      checkTracks: [],
      questions: [],
      ratio: { recent: 0, total: 0 },
      used: [],
      courseStatus: "not_target",
    };
  }
  const best = [...byTrack].sort(compare)[0];
  const result: CompletionResult = {
    ...best,
    stage,
    readyTracks: byTrack.filter((c) => c.status === "ready").map((c) => c.track),
    checkTracks: byTrack.filter((c) => c.status === "check").map((c) => c.track),
    courseStatus: best.status,
  };
  // 초급형은 장학금이 없어 학년을 보지 않는다.
  if (stage !== "basic" && !rules.completion.scholarshipGrades.includes(profile.grade)) {
    return { ...result, status: "not_target", reason: "grade" };
  }
  return result;
}
