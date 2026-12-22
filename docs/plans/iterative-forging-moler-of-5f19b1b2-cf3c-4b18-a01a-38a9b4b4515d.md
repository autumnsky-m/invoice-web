# 이전 방향(Notion) 자료 제거

## Context

2026-12-22에 "Notion에서 작성" 방향을 폐기하고 "웹에서 작성, Supabase 저장"으로 바꿨다. 남아 있는 Notion 문서·에이전트·작업 기록은 새 작업에 쓰이지 않고 혼동만 줄 수 있어 제거한다.

**사용자 결정**
- Notion 워크스페이스의 페이지는 그대로 두고 **이 프로젝트 폴더만** 정리한다.
- 백업 없이 삭제한다.
- 부수 자료(브라우저 점검 기록, shrimp의 Notion 작업, 옛 계획 파일, private의 Notion PDF)도 지운다.

## 1. 삭제

| 대상 | 되살리기 |
| --- | --- |
| `docs/notion/` 6개 파일 | 3개(2026-12-11)만 git으로 가능. 2026-12-22 사본 3개는 불가 |
| `tasks/003-notion-data-sources.md`, `tasks/004-notion-templates.md` | 불가 |
| `.claude/agents/dev/notion-api-expert.md` | git으로 가능 |
| `docs/plans/`의 `toasty-snuggling-naur-…`, `development-planner-wise-shannon-…` 2개 | 불가 |
| `.playwright-mcp/` 폴더 (약 12MB, git 제외) | 불가 |
| `docs/private/`에서 이름에 Notion이 든 PDF 2개 | 불가 |

`docs/private/`는 지우기 전에 대상이 정확히 2개인지 확인한다. 엑셀 원본은 건드리지 않고, 파일명은 어떤 문서에도 적지 않는다.

## 2. shrimp 작업 정리

`shrimp_data/tasks.json`에서 T3~T8(Notion 작업 6개)만 뺀다. 남는 것은 T1·T2(레퍼런스 분석)와 T9~T19, 모두 13개. `shrimp_data`에 자체 git이 있어 되살릴 수 있다.

## 3. 문서·주석 수정

| 파일 | 내용 |
| --- | --- |
| `docs/PRD.md` | 머리말의 이전 방향 설명, "Notion 연동은 하지 않습니다" 문장 삭제 |
| `docs/ROADMAP.md` | 이전 로드맵 안내 줄 삭제, "Notion" 언급 정리, Task 003·004 두 줄을 "Task 003·004: 폐기 (번호는 다시 쓰지 않음)" 한 줄로 |
| `CLAUDE.md` | 방향 전환을 설명한 줄 삭제 |
| `README.md` | 방향 전환 설명과 `docs/notion/` 링크 삭제 |
| `shrimp-rules.md` | Notion 안내·금지 문장, `docs/notion/` 행, "이전 방향의 작업은 실행하지 않는다" 삭제 |
| `tasks/000-sample.md` | "Notion 작업은 …" 문구 삭제 |
| `tasks/002-reference-analysis.md` | Notion 표시용 수식(5절)과 템플릿 구성(6-1, 6-2), 관련 체크 항목 삭제. **되살릴 수 없음** |
| `src/app/error.tsx` | 주석의 "Notion 장애" → "저장소 장애" |
| `src/app/not-found.tsx` | 주석의 "작성 중·철회·토큰 중복" → 새 PRD의 "틀린 링크·작성 중·발행 취소" |

`tasks/002`의 구조 지도·수식 대조(1~4절)는 PRD "금액 계산 규칙"의 근거라 남긴다. 6-3의 분류·기본 항목 이름도 MVP 이후 "품목 템플릿"에 쓸 수 있어 남긴다.

## 남기는 것

- `docs/setup/2026-12-16-starter-cleanup.md`: 완료한 Task 001의 기록(ROADMAP이 가리킴). Notion 언급이 남는다.
- 오늘 만든 계획 파일 2개와 이 파일.
- git 과거 커밋의 Notion 내용(기록을 다시 쓰지 않음).
- Notion 워크스페이스의 페이지와 claude.ai의 Notion 연결.

`.env.example`, `.env.local`, `.mcp.json`, `package.json`에는 지울 Notion 항목이 없다.

## 검증

1. `notion|노션` 검색(`node_modules`·`.next`·`.git` 제외): 남기는 것(위 보고서, 계획 파일, shrimp의 T2 설명)에서만 나와야 한다.
2. `docs/notion`, `tasks/003`, `tasks/004`, `notion-api-expert`를 가리키는 링크가 없는지 검색.
3. shrimp `list_tasks`가 13개이고 끊어진 의존 관계가 없는지 확인.
4. `typecheck` → `lint` → `format:check`(기존 실패 3건만) → `test:run` → `build`.
5. `git status`로 위 대상 외에 바뀐 파일이 없는지 확인.

코드는 주석 2줄만 바뀌므로 `code-reviewer`는 생략한다. 커밋은 하지 않는다.
