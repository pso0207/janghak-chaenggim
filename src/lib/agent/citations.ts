import { sourceById } from "@/lib/data";
import type { Citation } from "./types";

/** 도구 결과에 들어 있던 출처만 화면에 붙인다. */
export const toCitations = (ids: string[]): Citation[] =>
  [...new Set(ids)].flatMap((id) => {
    const s = sourceById.get(id);
    return s ? [{ id, title: s.title, url: s.url, checkedOn: s.checkedOn }] : [];
  });
