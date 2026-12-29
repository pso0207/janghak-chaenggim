import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { allow, clientIp } from "@/lib/agent/rate-limit";
import { DEFAULT_MODEL } from "@/lib/agent/run";
import { extractChanges } from "@/lib/notice/extract";
import { compareByRules } from "@/lib/notice/fields";

export const maxDuration = 30;
const Body = z.object({ notice: z.string().trim().min(10).max(12_000) });

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "공지 본문을 10자 이상 12,000자 이하로 넣어 주세요." }, { status: 400 });
  if (!allow("notice:" + clientIp(request), 5))
    return Response.json({ error: "요청이 너무 잦아요. 1분 뒤에 다시 해 주세요." }, { status: 429 });

  const { notice } = parsed.data;
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const changes = await extractChanges(new Anthropic().messages, notice, process.env.ANTHROPIC_MODEL || DEFAULT_MODEL, AbortSignal.timeout(25_000));
      return Response.json({ mode: "agent", changes });
    } catch (error) {
      console.error("notice extract failed:", error instanceof Anthropic.APIError ? error.status : error instanceof Error ? error.name : "unknown");
    }
  }
  return Response.json({ mode: "rules", changes: compareByRules(notice) });
}
