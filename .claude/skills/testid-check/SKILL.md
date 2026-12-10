---
name: testid-check
description: 화면마다 공고 2.6절의 data-testid가 빠짐없이 있는지 코드에서 검사한다. 화면을 고친 뒤 사용한다.
---
# testid-check

1. 아래 명령으로 코드에 있는 data-testid 이름을 모은다
   `grep -rhoE 'data-testid="[a-z0-9-]+"' app components | sort -u`
2. 공고 2.6.11의 목록(login-email … submitter)과 비교해, 빠진 이름과 목록에 없는 이름을 보고한다
3. 배포 뒤에는 공고 2.6.11의 표지 점검 코드를 화면마다 콘솔에서 실행하라고 안내한다(코드 검사는 화면 점검을 대신하지 않음)
