import { hasCourse, termsIn } from "./parse";

export type TextItem = { text: string; x: number; y: number; width: number; height: number };
type Cell = { text: string; x0: number; x1: number };
type Row = { y: number; cells: Cell[] };

function toRows(items: TextItem[]): Row[] {
  const rows: { y: number; items: TextItem[] }[] = [];
  // 띄어쓰기를 제어 문자로 저장한 PDF가 있어 빈칸으로 바꾼다.
  const clean = items.map((i) => ({ ...i, text: i.text.replace(/\p{Cc}/gu, " ") })).filter((i) => i.text.trim());
  for (const it of clean.sort((a, b) => b.y - a.y)) {
    const last = rows.at(-1);
    if (last && Math.abs(last.y - it.y) <= Math.max(2, it.height * 0.4)) last.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows.map(({ y, items: own }) => {
    const cells: Cell[] = [];
    for (const it of own.sort((a, b) => a.x - b.x)) {
      const last = cells.at(-1);
      const gap = last ? it.x - last.x1 : Infinity;
      // 낱말 사이는 붙이고 표의 칸 사이는 나눈다.
      if (last && gap < it.height * 0.7) {
        last.text += (gap > it.height * 0.12 ? " " : "") + it.text;
        last.x1 = it.x + it.width;
      } else cells.push({ text: it.text, x0: it.x, x1: it.x + it.width });
    }
    return { y, cells };
  });
}

/** 학기 제목이 옆으로 나란히 놓인 성적표는 단을 나눠 왼쪽부터 읽는다. */
function columnStarts(rows: Row[]): number[] {
  const left = Math.min(...rows.filter((r) => r.cells.some((c) => hasCourse(c.text))).map((r) => r.cells[0].x0));
  if (!Number.isFinite(left)) return [];
  let centers: number[] = [];
  for (const r of rows)
    for (const c of r.cells) {
      const mid = (c.x0 + c.x1) / 2;
      if (termsIn(c.text).length === 1 && !centers.some((m) => Math.abs(m - mid) < 60)) centers.push(mid);
    }
  centers.sort((a, b) => a - b);
  while (centers.length > 1) {
    const starts = centers.map((c) => left + c - centers[0] - 3);
    const empty = starts.findIndex(
      (s, i) => !rows.some((r) => r.cells.some((c) => c.x0 >= s && c.x0 < (starts[i + 1] ?? Infinity) && hasCourse(c.text))),
    );
    if (empty < 0) return starts.slice(1);
    centers = centers.filter((_, i) => i !== empty);
  }
  return [];
}

/** PDF 한 쪽의 글자를 표의 행으로 바꾼다. 칸은 탭으로 나눈다. */
export function pageToLines(items: TextItem[]): string[] {
  const rows = toRows(items);
  const edges = [-Infinity, ...columnStarts(rows), Infinity];
  return edges.slice(0, -1).flatMap((from, i) =>
    rows
      .map((r) => r.cells.filter((c) => c.x0 >= from && c.x0 < edges[i + 1]).map((c) => c.text).join("\t"))
      .filter(Boolean),
  );
}
