import { readFileSync } from "node:fs";
import { courseById, faq, findCourseId, questionById, rules, sourceById, sources, trackById } from "../src/lib/data";

const errors: string[] = [];
const need = (ok: boolean, message: string) => ok || errors.push(message);
const unique = (label: string, ids: string[]) =>
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => errors.push(`${label} id가 겹쳐요: ${id}`));

unique("출처", sources.map((s) => s.id));
unique("FAQ", faq.map((f) => f.id));
unique("과목", rules.courses.map((c) => c.id));
unique("확인할 질문", rules.openQuestions.map((q) => q.id));

const source = (id: string, where: string) => need(sourceById.has(id), `${where}: 없는 출처 ${id}`);
const question = (id: string, where: string) => need(questionById.has(id), `${where}: 없는 확인할 질문 ${id}`);
const contact = (id: string, where: string) => need(id in rules.contacts, `${where}: 없는 문의처 ${id}`);
const course = (id: string, where: string) => need(courseById.has(id), `${where}: 없는 과목 ${id}`);

for (const d of rules.departments) d.tracks.forEach((t) => need(trackById.has(t), `${d.id}: 없는 트랙 ${t}`));
for (const t of rules.tracks) {
  contact(t.contact, t.id);
  unique(`${t.id} 트랙 과목`, t.courses.map((c) => c.courseId));
  for (const c of t.courses) {
    course(c.courseId, t.id);
    if (c.openQuestion) question(c.openQuestion, `${t.id}/${c.courseId}`);
    const immersion = courseById.get(c.courseId)?.type === "immersion";
    need(immersion === c.level.endsWith("Imm"), `${t.id}/${c.courseId}: 과목 유형과 단계가 맞지 않아요`);
  }
}
Object.entries(rules.courseAliases).forEach(([alias, id]) => {
  course(id, `별칭 ${alias}`);
  need(findCourseId(alias) === id, `별칭 ${alias}이(가) 다른 과목으로 풀려요`);
});
rules.courses.forEach((c) => need(findCourseId(c.name) === c.id, `과목명 ${c.name}이(가) 다른 과목으로 풀려요`));
rules.notOfferedIn2026List.forEach((id) => {
  course(id, "올해 미모집 목록");
  need(!courseById.get(id)?.offerings2026, `${id}: 모집 기록과 미모집 목록이 서로 달라요`);
});
rules.models.forEach((m) => m.mustInclude?.forEach((id) => course(id, m.id)));
source(rules.completion.source, "completion");
source(rules.milestoneAward.source, "milestoneAward");
rules.scholarships.forEach((s) => {
  s.sources.forEach((x) => source(x, s.id));
  s.openQuestions.forEach((x) => question(x, s.id));
});
rules.basicCertificate.sources.forEach((x) => source(x, "basicCertificate"));
question(rules.basicCertificate.openQuestion, "basicCertificate");
rules.openQuestions.forEach((q) => {
  contact(q.contact, q.id);
  q.sources.forEach((x) => source(x, q.id));
  need(!q.answer === !q.answeredOn, `${q.id}: 답과 답 받은 날짜는 함께 적어야 해요`);
});
Object.values(rules.milestones).forEach((p) => {
  source(p.source, p.name);
  unique(`${p.name} 항목`, [...p.areas.flatMap((a) => a.items), ...p.bonus].map((i) => i.id));
  p.areas.forEach((a) => a.openQuestion && question(a.openQuestion, a.id));
  const ids = p.areas.flatMap((a) => a.items).map((i) => i.id);
  [...(p.tierItems ?? []), ...(p.overlaps ?? []).flatMap((o) => [o.item, o.with])].forEach((id) =>
    need(ids.includes(id), `${p.name}: 없는 항목 ${id}`),
  );
  need(!p.tierItems === !p.tierNeeds, `${p.name}: 필수 활동과 등급별 가짓수는 함께 적어야 해요`);
  if (p.tierQuestion) question(p.tierQuestion, p.name);
  need(p.areas.reduce((n, a) => n + a.cap, 0) === p.baseMax, `${p.name}: 영역 한도의 합이 ${p.baseMax}점이 아니에요`);
});
faq.forEach((f) => {
  contact(f.contact, f.id);
  f.sources.forEach((x) => source(x, f.id));
  f.openQuestions.forEach((x) => question(x, f.id));
  need(f.sources.length > 0, `${f.id}: 근거가 없어요`);
  if (f.status === "partial") need(f.answer.includes("확인") || /공개되지|공지되지/.test(f.answer), `${f.id}: 일부만 확인된 답인데 그 말이 없어요`);
});

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const cases = read("../tests/cases.json");
for (const c of cases.judgement) for (const t of c.profile.courses) course(t.courseId, c.id);
for (const c of cases.milestone) {
  const p = rules.milestones[c.program as "bootcamp" | "sw"];
  const items = [...p.areas.flatMap((a) => a.items), ...p.bonus];
  for (const a of c.activities)
    need(!!items.find((i) => i.id === a.item)?.options.some((o) => o.id === a.option), `${c.id}: 없는 활동 ${a.item}/${a.option}`);
}
for (const q of read("../tests/questions.json"))
  for (const id of q.expect.ids ?? []) need(faq.some((f) => f.id === id), `${q.id}: 없는 FAQ ${id}`);

if (errors.length) {
  console.error(errors.map((e) => "✗ " + e).join("\n"));
  process.exit(1);
}
console.log(`✓ 데이터 이상 없음: 과목 ${rules.courses.length}, 트랙 ${rules.tracks.length}, FAQ ${faq.length}, 출처 ${sources.length}, 확인할 질문 ${rules.openQuestions.length}`);
