"use client";
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { courseById, departmentById, rules, trackById } from "@/lib/data";
import type { Profile } from "@/lib/engine/completion";
import { isIsoDate, todayInSeoul } from "@/lib/engine/deadlines";
import { RECORD_STAGES, type MilestoneRecord } from "@/lib/engine/records";
import { exampleById } from "@/lib/examples";

type Area = "local" | "session";

/** 브라우저 저장소에 든 값을 React가 구독할 수 있게 감싼다. 서버로는 보내지 않는다. */
function createStore<T>(key: string, area: Area, fallback: T, parse: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let lastRaw: string | null | undefined;
  let lastValue = fallback;
  const storage = () => (area === "local" ? window.localStorage : window.sessionStorage);
  const read = () => {
    let raw: string | null = null;
    try {
      raw = storage().getItem(key);
    } catch {
      // 저장소를 막아 둔 브라우저에서는 메모리에 든 값만 쓴다.
      return lastValue;
    }
    if (raw !== lastRaw) {
      lastRaw = raw;
      try {
        lastValue = raw === null ? fallback : parse(JSON.parse(raw));
      } catch {
        lastValue = fallback;
      }
    }
    return lastValue;
  };
  const set = (value: T | null) => {
    try {
      if (value === null) storage().removeItem(key);
      else storage().setItem(key, JSON.stringify(value));
    } catch {
      lastValue = value ?? fallback;
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    window.addEventListener("storage", l);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", l);
    };
  };
  return { get: read, set, use: () => useSyncExternalStore(subscribe, read, () => fallback) };
}

const Draft = z.object({
  department: z.enum(["cse", "ie", "ds", "other"]).nullable(),
  grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
  /** 수강 시기를 아직 고르지 않은 과목은 term이 빈 문자열이다. */
  courses: z.array(z.object({ courseId: z.string(), term: z.string() })),
});
export type Draft = z.infer<typeof Draft>;
const emptyDraft: Draft = { department: null, grade: null, courses: [] };

export const draftStore = createStore<Draft>("jc-draft", "local", emptyDraft, (raw) => {
  const d = Draft.parse(raw);
  return { ...d, courses: d.courses.filter((c) => courseById.has(c.courseId)) };
});
export const checkedStore = createStore<string[]>("jc-checked", "local", [], (raw) => z.array(z.string()).parse(raw));
const Counts = z.record(z.string(), z.number());
export const countsStore = createStore<Record<string, number>>("jc-milestone", "local", {}, (raw) => Counts.parse(raw));
const MilestoneRecordShape = z.object({
  id: z.string(),
  program: z.enum(["bootcamp", "sw"]),
  item: z.string(),
  option: z.string(),
  count: z.number().int().min(1).max(999),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  title: z.string().max(60),
  stage: z.enum(RECORD_STAGES),
});
/** 배점표에서 사라진 항목의 기록은 읽을 때 뺀다. */
export const recordsStore = createStore<MilestoneRecord[]>("jc-milestone-records", "local", [], (raw) =>
  z.array(MilestoneRecordShape).parse(raw).filter((r) => {
    const p = rules.milestones[r.program];
    return [...p.areas.flatMap((a) => a.items), ...p.bonus].some((i) => i.id === r.item && i.options.some((o) => o.id === r.option));
  }),
);
export const exampleStore = createStore<string>("jc-example", "session", "", (raw) => z.string().parse(raw));
const dateStore = createStore<string>("jc-date", "session", "", (raw) => (isIsoDate(raw as string) ? (raw as string) : ""));

export const useHydrated = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

const dateFromUrl = () => {
  const value = new URLSearchParams(window.location.search).get("date");
  return isIsoDate(value) ? value : null;
};

/** 화면이 기준으로 삼는 날짜. 주소의 ?date=, 시연 날짜, 오늘 순서로 고른다. 첫 렌더에서는 null이다. */
export function useToday(): { today: string | null; isDemo: boolean } {
  const saved = dateStore.use();
  const hydrated = useHydrated();
  if (!hydrated) return { today: null, isDemo: false };
  const demo = dateFromUrl() ?? (saved || null);
  return { today: demo ?? todayInSeoul(), isDemo: demo !== null };
}

export function setDemoDate(date: string | null) {
  const url = new URL(window.location.href);
  if (url.searchParams.has("date")) {
    url.searchParams.delete("date");
    window.history.replaceState(null, "", url);
  }
  dateStore.set(date);
}

/** 다른 화면으로 옮겨도 시연 날짜가 이어지게 주소의 값을 저장해 둔다. */
export function rememberUrlDate() {
  const date = dateFromUrl();
  if (date) dateStore.set(date);
}

/** 학과가 신청할 수 있는 트랙의 과목만 남기고, 빠진 값이 있으면 null을 준다. */
export function toProfile(draft: Draft): Profile | null {
  if (!draft.department || !draft.grade) return null;
  const allowed = new Set(
    departmentById.get(draft.department)!.tracks.flatMap((t) => trackById.get(t)!.courses.map((c) => c.courseId)),
  );
  return {
    department: draft.department,
    grade: draft.grade,
    courses: draft.courses.filter((c) => c.term && allowed.has(c.courseId)),
  };
}

/** 예시 학생을 보고 있으면 예시를, 아니면 직접 입력한 상황을 준다. */
export function useProfile(exampleParam?: string | null) {
  const draft = draftStore.use();
  const saved = exampleStore.use();
  const example = exampleById(exampleParam ?? (saved || null));
  return { profile: example?.profile ?? toProfile(draft), example };
}
