# 공고 2.6.11 표지 점검 (2026-12-11 01:52~02:07, 배포판 2a1ae05)

- 방법: 공고 2.6.11의 표지 점검 코드(ALL 목록 45개, ① 있는 표지 ② 공고에 없는 이름)를 화면에서 실행. 현재 화면은 코드를 원문 그대로 실행했고, 다른 화면은 같은 검사를 fetch로 받은 화면 HTML에 적용함
- 판정: ② 공고에 없는 이름은 모든 화면에서 0개

| 화면 | 계정 | ① 공고 표지 |
|---|---|---|
| / | 외부인 | login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter |
| / | 출제자2 | logout, contest-new, contest-link, build-sha, submitter (원문 코드 실행) |
| /contests/new | 출제자2 | contest-title, contest-starts, contest-ends, contest-save, build-sha, submitter |
| /contests/3 (시작 전, 초안 1개) | 출제자2 | question-body, question-choice-1~4, question-correct, question-save, source-text, source-save, ai-draft, question-criterion, question-evidence, question-evidence-source, question-approve, result, leaderboard-link, build-sha, submitter (18개, 원문 코드 실행) |
| /contests/2 (시작 뒤) | 출제자2 | leaderboard-link, build-sha, submitter |
| /contests/2/attempts | 출제자2 | leave-count, build-sha, submitter |
| /contests/2/leaderboard | 출제자2 | leaderboard-row, rank, name, score, elapsed, build-sha, submitter |
| /contests/3 | 외부인 | leaderboard-link, build-sha, submitter |
| /contests/1/leaderboard | 외부인 | leaderboard-row, rank, name, score, elapsed, build-sha, submitter |
| / | 응시자1 | logout, contest-link, build-sha, submitter |
| /contests/1 (끝남) | 응시자1 | my-answers-link, leaderboard-link, build-sha, submitter |
| /contests/3 (진행 중) | 응시자1 | start-attempt, my-answers-link, leaderboard-link, build-sha, submitter |
| /contests/3/attempt | 응시자1 | attempt-question, answer-choice, submit-answers, build-sha, submitter |
| /contests/3/my (공개 전) | 응시자1 | my-answers, my-score, my-answer-row, my-choice, build-sha, submitter (correct-choice 없음) |
| /contests/1/my (공개 뒤) | 응시자1 | my-answers, my-score, my-answer-row, my-choice, correct-choice, build-sha, submitter |

## 표지 배치 규칙 확인

- 초안 카드(2.6.10): question-approve가 있는 카드 안에 본문 글 1개("태양계에서 크기가 가장 큰 행성은?"), 다른 초안 본문 0개
- 승인한 문항(2.6.5): 승인 5개 뒤 question-approve 0개, "승인 취소" 단추 5개
- 응시 화면(2.6.6): attempt-question 5개, 각 안에 answer-choice 4개, 문항 밖 answer-choice 0개
- 내 답안(2.6.7): 공개 전 my-answer-row 5행 중 정답·오답·맞음·틀림·✓ 글이 있는 행 0개, my-score는 my-answers 안. 공개 뒤 5행마다 my-choice, correct-choice
- 제출 결과: "제출: 점수 3"
