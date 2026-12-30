import { rules } from "@/lib/data";

/** 처음 온 학생이 막히기 쉬운 말. 숫자는 rules.json에서 가져와 규칙이 바뀌면 함께 바뀐다. */
export type Term = { id: string; word: string; meaning: string; sources: string[] };

const { recentFromYear, recentRatio, immersionWeight } = rules.completion;
const modelCount = (stage: "intermediate" | "advanced") => rules.models.filter((m) => m.stage === stage).length;

export const terms: Term[] = [
  { id: "bootcamp", word: "부트캠프", meaning: "AI융합교육원이 운영하는 AI 교육 과정이에요. 정해진 과목을 들으면 이수로 인정받고 3·4학년은 장학금도 신청할 수 있어요.", sources: ["page-bootcamp", "notice-completion"] },
  { id: "track", word: "트랙", meaning: `과목을 분야별로 묶은 것이에요. 클라우드 AI, 산업 AI 등 ${rules.tracks.length}개가 있고 학과마다 신청할 수 있는 트랙이 달라요. 한 번 신청할 때 여러 트랙의 과목을 섞을 수 없어요.`, sources: ["notice-completion"] },
  { id: "stage", word: "초급형·중급형·고급형", meaning: "이수 단계예요. 단계마다 들어야 할 과목이 달라요. 장학금은 중급형과 고급형에만 있어요.", sources: ["notice-completion"] },
  { id: "model", word: "이수모델", meaning: `한 단계를 채우는 과목 조합이에요. 중급형은 ${modelCount("intermediate")}가지, 고급형은 ${modelCount("advanced")}가지가 있고 그중 하나만 채우면 돼요.`, sources: ["guide-intermediate", "guide-advanced"] },
  { id: "regular", word: "교과형", meaning: "정규 교과목으로 듣는 과목이에요. 50% 규칙을 따질 때 1과목으로 쳐요.", sources: ["notice-completion"] },
  { id: "immersion", word: "몰입형 PBL", meaning: `계절학기에 프로젝트를 하며 배우는 수업이에요. 50% 규칙을 따질 때 ${immersionWeight}과목으로 쳐요.`, sources: ["notice-completion"] },
  { id: "sprint", word: "AI 스프린트 PBL", meaning: "교과형 3과목으로 중급형을 이수하려면 꼭 들어야 하는 과목이에요. 이름에 PBL이 있지만 교과형으로 쳐요.", sources: ["notice-completion"] },
  { id: "ratio", word: "50% 규칙", meaning: `신청할 때 내는 과목의 ${recentRatio * 100}% 이상은 ${recentFromYear}년 이후에 들은 과목이어야 해요.`, sources: ["notice-completion"] },
  { id: "planned", word: "이수 예정", meaning: "지금 듣는 과목까지 합치면 이번 학기에 조건을 채운다는 뜻이에요. 이때도 신청할 수 있어요.", sources: ["notice-completion"] },
  { id: "supplement", word: "서류 보완", meaning: "신청한 뒤 성적이 확정되면 성적증명서 같은 나머지 서류를 올리는 단계예요.", sources: ["notice-completion"] },
  { id: "milestone", word: "마일스톤", meaning: "공모전, 자격증, 인턴십 같은 활동을 점수로 바꿔 장학생을 뽑는 제도예요. 부트캠프와 SW중심대학이 따로 운영해요.", sources: ["notice-milestone", "page-milestone"] },
  { id: "cap", word: "한도", meaning: "한 항목에서 받을 수 있는 가장 높은 점수예요. 넘긴 만큼은 점수에 들어가지 않아요.", sources: ["page-milestone"] },
  { id: "evidence", word: "증빙", meaning: "활동했다는 것을 보여 주는 서류예요. 상장, 참가확인증, 자격증 사본 등이 있어요.", sources: ["page-milestone"] },
  { id: "pcc", word: "PCC", meaning: "프로그래머스에서 보는 코딩 시험이에요. PCCP Lv.1 이상이면 점수가 있어요.", sources: ["page-milestone"] },
  { id: "topcit", word: "TOPCIT", meaning: "SW 실무 역량을 재는 시험이에요. SW중심대학 마일스톤에서 수준2 이상이면 점수가 있어요.", sources: ["page-milestone"] },
];
export const termById = new Map(terms.map((t) => [t.id, t]));
