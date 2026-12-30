import { describe, expect, it } from "vitest";
import { sourceById } from "@/lib/data";
import { terms } from "@/lib/glossary";

describe("용어 풀이", () => {
  it("모든 말에 확인한 출처가 있고 id가 겹치지 않는다", () => {
    expect(new Set(terms.map((t) => t.id)).size).toBe(terms.length);
    for (const t of terms) {
      expect(t.sources.length, t.word).toBeGreaterThan(0);
      for (const id of t.sources) expect(sourceById.has(id), `${t.word}: ${id}`).toBe(true);
    }
  });
});
