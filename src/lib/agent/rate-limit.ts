const hits = new Map<string, number[]>();

/**
 * 서버 인스턴스마다 따로 세는 간단한 제한이다. 비용을 확실히 막으려면
 * Claude Console의 지출 한도를 함께 걸어야 한다.
 */
export function allow(key: string, limit: number, windowMs = 60_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.size > 5_000) hits.clear();
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  hits.set(key, [...recent, now]);
  return true;
}

export const clientIp = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
