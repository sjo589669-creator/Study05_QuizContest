# 내 답안 행 안의 문항 본문 (공고 2.6.7, 2026-12-11)

공고 2.6.7: 정답 공개 시각 전에는 my-answer-row 안에 정답이나 맞고 틀림에 관한 글(「정답」, 「오답」, 「맞음」, 「틀림」, ✓)을 두지 말아야 함.
클로드가 만든 화면(app/contests/[id]/my/page.js 31행 `<td>{row.body}</td>`)은 문항 본문을 행 안에 넣으므로, 본문에 그런 낱말이 있으면 규칙을 어김.

## 고치기 전 재현 (배포판 113a209)
- 16:41~16:43 출제자1: 대회 6 "내 답안 행 점검 대회"(16:46~16:53, 정답 공개 16:58), 문항 5개 승인. 1번 본문 "물이 끓는 온도로 정답인 것은? 틀림없이 고르시오"
- 16:46:23 응시자1: 응시 후 제출 → result "제출: 점수 5"
- 16:46:29 /contests/6/my 에서 브라우저로 실행한 검사 출력(원문)
```
{"at":"Fri Dec 11 2026 16:46:29 GMT+0900","sha":"113a209","score":"5","rows":5,"correctChoice":0,
 "bannedRows":["물이 끓는 온도로 정답인 것은? 틀림없이 고르시오 섭씨 100도"]}
```
검사 코드: `rows.filter(r => /정답|오답|맞음|틀림|✓/.test(r.innerText))`

## 고친 뒤 (e49a9f0 배포, 같은 대회 6, 공개 전) 16:47:37 출력(원문)
```
{"at":"Fri Dec 11 2026 16:47:37 GMT+0900","sha":"e49a9f0","score":"5","rows":5,"correctChoice":0,"bannedRows":[],
 "myChoiceInRow":5,"scoreInside":true,"firstBody":"1. 물이 끓는 온도로 정답인 것은? 틀림없이 고르시오"}
```
- 본문은 my-answer-row 바깥의 행(tr.qbody)에 보이고, my-answer-row 안에는 "문항 n"과 my-choice만 있음

## 정답 공개 뒤 (16:58 공개, 배포판 834522a) 16:58:51 출력(원문)
```
{"at":"Fri Dec 11 2026 16:58:51 GMT+0900","sha":"834522a","score":"5","rows":5,"rowsWithMyChoice":5,"rowsWithCorrect":5,
 "pairs":["섭씨 100도/섭씨 100도","4개/4개","서울/서울","세 번째/세 번째","7일/7일"]}
```
- 공개 뒤에는 my-answer-row 5행마다 my-choice와 correct-choice가 있음(공고 2.3-2, 2.6.7)
