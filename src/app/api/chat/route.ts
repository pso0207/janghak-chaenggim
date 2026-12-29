import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { courseById } from "@/lib/data";
import { answerBySearch } from "@/lib/agent/fallback";
import { maskPersonal } from "@/lib/agent/mask";
import { allow, clientIp } from "@/lib/agent/rate-limit";
import { AgentUnavailable, runAgent } from "@/lib/agent/run";
import { isIsoDate, todayInSeoul } from "@/lib/engine/deadlines";

export const maxDuration = 30;
const AGENT_TIMEOUT_MS = 10_000;

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(40),
  profile: z
    .object({
      department: z.enum(["cse", "ie", "ds", "other"]),
      grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      courses: z
        .array(z.object({ courseId: z.string().refine((id) => courseById.has(id)), term: z.string().regex(/^20\d{2}-(1|2|여름|겨울)$/) }))
        .max(60),
    })
    .nullish(),
  today: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.messages.at(-1)!.role !== "user")
    return Response.json({ error: "질문을 다시 적어 주세요. 한 번에 2,000자까지 보낼 수 있어요." }, { status: 400 });
  if (!allow(clientIp(request), 12))
    return Response.json({ error: "질문이 너무 잦아요. 1분 뒤에 다시 물어봐 주세요." }, { status: 429 });

  const { messages, profile, today } = parsed.data;
  const question = maskPersonal(messages.at(-1)!.text).text;
  if (!process.env.ANTHROPIC_API_KEY) return Response.json(answerBySearch(question));

  try {
    const answer = await runAgent({
      client: new Anthropic().messages,
      model: process.env.ANTHROPIC_MODEL,
      messages,
      profile,
      today: isIsoDate(today) ? today : todayInSeoul(),
      signal: AbortSignal.timeout(AGENT_TIMEOUT_MS),
    });
    return Response.json(answer);
  } catch (error) {
    // 질문 내용은 로그에 남기지 않는다.
    if (error instanceof AgentUnavailable) console.warn("agent unavailable:", error.message);
    else if (error instanceof Anthropic.APIUserAbortError) console.warn("agent timeout");
    else if (error instanceof Anthropic.APIError) console.error("claude api error:", error.status, error.type);
    else console.error("agent error:", error instanceof Error ? error.name : "unknown");
    return Response.json(answerBySearch(question));
  }
}
