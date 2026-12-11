# 보안 헤더와 AI 초안 저장 실패 안내 (2026-12-11 16:0x KST)

## 찾은 곳 (코드 읽기로 찾음, 04ab7c4 판)
1. `next.config.mjs`에 응답 헤더 설정이 없음: 다른 사이트가 응시 화면을 iframe으로 감쌀 수 있음(클릭재킹), X-Powered-By 노출
2. `app/actions.js` aiDraft: AI 응답은 왔으나 DB가 초안 저장을 거절하면 result가 "막힘"으로 시작함. 공고 2.6.4 ai-draft는 실패하면 result에 "실패"를 보이고 손으로 넣는 칸을 안내하라고 함

## 고친 뒤 로컬 확인 (next build && next start, 명령과 출력 원문)
```
$ curl -sI http://localhost:3123/contests/1/leaderboard | grep -iE 'HTTP|x-frame|content-security|nosniff|referrer|powered'
HTTP/1.1 200 OK
X-Frame-Options: DENY
Content-Security-Policy: frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```
X-Powered-By 줄은 나오지 않음(poweredByHeader: false).

- 2번은 OPENROUTER_API_KEY가 없는 지금 배포 앱에서 재현할 수 없어, 코드만 고치고 재현 증거는 없음
- 배포 앱 확인: 아래에 이어 적음

## 배포 앱 확인 (16:03:56 KST, Claude 앱 브라우저에서 fetch('/')의 응답 헤더, 원문)
```
{"at":"Fri Dec 11 2026 16:03:56 GMT+0900","csp":"frame-ancestors 'none'","nosniff":"nosniff","powered":null,
 "ref":"strict-origin-when-cross-origin","sha":"6f52788","status":200,"submitter":"1981 조서형","xfo":"DENY"}
```

## 외부인 흐름 (로그아웃 상태, 같은 시각)
- 첫 화면 data-testid: login-email, login-password, login-submit, login-github, contest-link(5개), build-sha, submitter
- 대회 화면: leaderboard-link, build-sha, submitter
- 순위표(대회 1): `1 | 응시자1 | 5 | 76`
- 대회 1~5의 순위표 HTML에서 이메일 형태 문자열 검색(/[\w.+-]+@[\w-]+\.[\w.]+/) → 모두 false
  - 처음에는 innerText에 "@"가 있어 이메일 노출로 의심했으나, 원문을 보니 Next.js 스크립트("$@e")와 CSS("@media") 글자였음

## AI 키 설정 (2026-12-11 17:06)
- 사용자가 Vercel 환경 변수에 OPENROUTER_API_KEY(Secret, Production)를 저장함. 값은 클로드가 보지 않음
- 환경 변수를 반영하려고 이 기록 커밋을 푸시해 새 Production 배포를 만듦(대시보드 Redeploy는 본인 확인 단계에서 멈춤)
