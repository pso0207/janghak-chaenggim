import { rules } from "@/lib/data";

export type Deadline = {
  id: string;
  title: string;
  /** YYYY-MM-DD, Asia/Seoul */
  date: string;
  /** 자료마다 날짜가 다를 때 나머지 날짜 */
  altDate?: string;
  detail: string;
  url: string;
  sources: string[];
  openQuestion?: string;
};

/** Asia/Seoul 기준 오늘 날짜. */
export const todayInSeoul = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: rules.timezone, dateStyle: "short" }).format(now);

export const isIsoDate = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

const S = (id: string) => rules.scholarships.find((s) => s.id === id)!;
const completion = S("completion-intermediate");
const milestone = S("milestone-bootcamp");
const [basicEarly, basicLate] = [...rules.basicCertificate.applyUntil].sort();

export const deadlines: Deadline[] = [
  {
    id: "apply",
    title: "중급형·고급형 이수신청",
    date: completion.applyUntil!,
    detail: "활동계획서를 올려요. 이수 예정이어도 신청할 수 있어요.",
    url: completion.applyUrl,
    sources: ["notice-completion"],
  },
  {
    id: "milestone",
    title: "부트캠프 마일스톤 신청",
    date: milestone.applyUntil!,
    detail: "4학년만 신청해요. 활동 실적과 증빙서류를 올려요.",
    url: milestone.applyUrl,
    sources: ["notice-milestone"],
  },
  {
    id: "supplement",
    title: "중급형·고급형 서류 보완",
    date: completion.supplementUntil!,
    detail: "1월 6일부터 열려요. 신청 화면에는 성적확정일부터 3일 이내라고 적혀 있으니 1월 8일 전에 끝내는 게 안전해요.",
    url: completion.supplementUrl!,
    sources: ["notice-completion", "apply-advanced"],
    openQuestion: "supplement-window",
  },
  {
    id: "basic",
    title: "초급형 이수신청",
    date: basicEarly,
    altDate: basicLate,
    detail: "신청 화면은 1월 10일, 공지는 1월 17일이에요. 빠른 날짜에 맞추는 게 안전해요.",
    url: rules.basicCertificate.applyUrl,
    sources: ["apply-basic", "notice-completion"],
    openQuestion: "basic-deadline",
  },
];

export const upcoming = (today: string) =>
  deadlines.filter((d) => daysUntil(d.date, today) >= 0).sort((a, b) => a.date.localeCompare(b.date));

export type Phase = "before" | "apply" | "waiting" | "supplement" | "closed";

/** 이수 장학금 신청이 지금 어느 단계인지. */
export function completionPhase(today: string): Phase {
  if (today < completion.applyFrom!) return "before";
  if (today <= completion.applyUntil!) return "apply";
  if (today < completion.supplementFrom!) return "waiting";
  if (today <= completion.supplementUntil!) return "supplement";
  return "closed";
}

export const milestoneOpen = (today: string) => today <= milestone.applyUntil!;

/** 성적증명서 발급일이 성적 확정일 이후인지. */
export const isCertificateValid = (issuedOn: string) => issuedOn >= rules.completion.gradeFixedOn;

const escapeText = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
const compact = (iso: string) => iso.replaceAll("-", "");
const nextDay = (iso: string) => new Date(Date.parse(iso) + 86_400_000).toISOString().slice(0, 10);

/** 75바이트가 넘는 줄은 RFC 5545에 맞춰 접는다. */
function fold(line: string) {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (size + n > 73) {
      out.push(current);
      current = " ";
      size = 1;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n");
}

/** 종일 일정과 3일 전, 1일 전 오전 9시 알림이 든 .ics 문자열. */
export function buildIcs(items: Deadline[], stamp = new Date()): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const alarm = (days: number, title: string) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`${title} ${days}일 전`)}`,
    // 종일 일정은 0시에 시작하므로 9시간을 더해 오전 9시에 울리게 한다.
    `TRIGGER:-P${days - 1}DT15H`,
    "END:VALARM",
  ];
  const events = items.flatMap((d) => [
    "BEGIN:VEVENT",
    `UID:${d.id}-${compact(d.date)}@janghak-chaenggim`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;VALUE=DATE:${compact(d.date)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(d.date))}`,
    `SUMMARY:${escapeText(`[마감] ${d.title}`)}`,
    `DESCRIPTION:${escapeText(d.detail)}`,
    `URL:${d.url}`,
    ...alarm(3, d.title),
    ...alarm(1, d.title),
    "END:VEVENT",
  ]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//janghak-chaenggim//KO", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"]
    .map(fold)
    .join("\r\n")
    .concat("\r\n");
}
