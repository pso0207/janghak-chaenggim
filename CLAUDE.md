# 장학챙김 작업 규칙

기획은 `PLAN.md`, 실행 방법은 `README.md`를 본다.

## 바꾸면 안 되는 것
- 이수 여부, 금액, 점수는 `src/lib/engine`만 계산한다. 프롬프트나 화면에 계산을 넣지 않는다.
- 규칙 값은 `data/rules.json`에서 고친다. 값을 고치면 `data/sources.json`의 근거와 확인한 날짜도 함께 고친다.
- 공식 자료에 없는 내용은 지어내지 않는다. 자료끼리 다르면 `openQuestions`에 넣고 "확인 필요"로 둔다.
- 합격 가능성, 등수, 정확한 지급액은 보여 주지 않는다.
- 부산대, 교육부, KIAT 로고를 쓰지 않고 공식 사이트처럼 꾸미지 않는다.
- 이름, 학번, 계좌번호를 묻거나 저장하지 않는다. 질문 내용을 로그에 남기지 않는다.

## Claude API
- `temperature`, `top_p`, `top_k`를 보내지 않는다. `tool_choice`는 `auto`, 도구는 `strict: true`로 둔다.
- 응답의 thinking 블록은 고치지 않고 그대로 돌려보낸다.
- 링크는 모델이 쓰지 않는다. `citations.ts`가 붙인다.

## 글
- 화면 문장은 해요체로 짧게 쓴다. 상태는 색만으로 구분하지 않고 글자를 함께 쓴다.

## 끝내기 전에
`npm run typecheck`, `npm test`, `npm run check:data`, `npm run build`를 돌린다. 화면을 고쳤으면 폭 360px에서 본다.
