# MCP 프롬프트 testid 오류 재현 (2026-12-11 16:1x KST, 고치기 전 커밋 06e1465를 따로 복제해 실행)

```
$ git log -1 --oneline
06e1465 MCP 대화 화면 3가지용 프롬프트(공고 3.3-4)
$ grep -noE 'contest-(card|status)' docs/mcp-prompts.md
26:contest-card
26:contest-status
$ grep -rhoE 'data-testid="contest-[a-z-]+"' app components | sort -u
data-testid="contest-ends"
data-testid="contest-link"
data-testid="contest-new"
data-testid="contest-save"
data-testid="contest-starts"
data-testid="contest-title"
```

- 프롬프트 26행이 가리킨 contest-card, contest-status는 앱 코드의 data-testid에 없음(공고 2.6절에도 없음). 고친 커밋: 1dea955
