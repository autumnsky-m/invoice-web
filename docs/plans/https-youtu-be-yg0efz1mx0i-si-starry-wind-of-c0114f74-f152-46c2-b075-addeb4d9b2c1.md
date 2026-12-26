# CLAUDE.md·서브 에이전트·명령어 점검

## 다음 작업: B 중 1·2번 (2026-12-26)

**Context**: A 항목은 12개 파일에 반영했습니다(`prd-validator`는 사용자 결정으로 그대로 둠). B에서는 1·2번만 권합니다. 대상은 `.claude/agents/dev/nextjs-app-developer.md` 한 파일이며, **삭제하는 내용은 없습니다.**

| 내용 | 위치 | 바꿀 내용 |
|---|---|---|
| "Sequential Thinking 필수" | `:71-73` 뒤 | **필수는 유지.** 도구가 없을 때의 안내를 추가 (아래) |
| "교육 플랫폼 MVP 특화 구조" | `:926` | 트리는 유지. 제목을 "구조 예시 (교육 플랫폼)"으로 하고 "대상 프로젝트에 맞게 바꿔 적용" 한 줄 추가 |
| "교육 플랫폼 특화" 체크리스트 | `:1316-1320` | 4개 항목 유지. 제목은 "서비스 구조", 강의 계층은 "예:"로, 관리자·모달 항목은 "필요하면" 조건 추가 |
| 모든 경로에 `loading.tsx` 요구 | `:56`, `:1274`, `:1353` | "필요한 경로에만" (스트리밍하면 없는 주소도 200으로 응답) |
| 예시의 고정 색 | `:728`, `:746`, `:886`, `:1170-1185` | 테마 토큰으로 교체 (`code-reviewer`는 고정 색을 지적함) |
| 생각 과정을 적으라는 응답 형식 | `:1334-1339`, `:1375` | "선택한 구조와 이유"로 |

**추가할 안내문** (설치 명령은 Claude Code MCP 문서와 서버 README 기준):

> 도구가 바로 보이지 않으면 `ToolSearch`로 먼저 불러옵니다. 그래도 없으면 결과 보고 맨 앞에 "Sequential Thinking 도구가 없어 사용하지 못했습니다"라고 알리고 설치 방법을 안내한 뒤, 도구 없이 설계를 진행합니다.
> - `claude mcp add sequential-thinking -- npx -y @modelcontextprotocol/server-sequential-thinking`
> - Windows(PowerShell): `claude mcp add sequential-thinking -- cmd /c npx -y @modelcontextprotocol/server-sequential-thinking`
> - 설치한 뒤 Claude Code를 다시 시작합니다.

3·4·5·6번은 하지 않습니다.

**확인 방법**: 파일에서 `bg-blue|bg-gray|bg-white`가 0건이고 `설계 단계 - 필수`와 체크리스트 항목이 남아 있는지 확인합니다. `git diff`로 위 항목만 바뀌었는지 봅니다. 문서 변경이라 빌드·테스트는 생략합니다.

---

아래는 앞서 승인하고 실행한 계획입니다.

## Context

직접 만든 설정을 현재 Claude 권장법과 비교해, 고칠 부분과 해결책을 정리합니다. 목표는 지시가 실제 도구·문서와 맞고, 위험한 명령은 확인을 거치게 하는 것입니다.

- **기준**: Claude Code 공식 문서(sub-agents, memory, skills, permissions, best-practices), Claude Code에 내장된 `claude-api` 스킬의 `prompt-audit` 안내
- **대상**: `CLAUDE.md`, `AGENTS.md`, `.claude/`의 에이전트 8개·명령어 5개·규칙·스킬
- ".env files, credential files, private keys, and a coding agent's settings and MCP files are outside this audit, so a prompt or model ID kept in one may not have been checked."
- "This audit did not run your code or prompts, so it has not measured what any change does on your project. Test each change before you rely on it."

## 에이전트 수정 원칙

`.claude/agents/`는 **다른 프로젝트에서도 쓰는 범용 에이전트**입니다.

- 이 프로젝트의 사실(설치 버전, 없는 파일, 라이트 고정 등)은 문제를 찾는 단서로만 씁니다.
- 수정 문구는 "프로젝트를 확인해서 따른다" 형태로 씁니다. 프로젝트 이름·버전·결정은 새로 넣지 않습니다.
- 작업 흐름, 예시, 다루는 기능의 범위는 유지합니다.
- **버전은 지우지 않고 최신 버전으로 적습니다.**

## 최신 버전 (2026-12-26 npm 확인)

| Next.js | React | Tailwind CSS | TypeScript | zod | TanStack Table |
|---|---|---|---|---|---|
| 16.5.3 | 19.3.1 | 4.3.5 | 7.1.2 | 4.6.7 | 9.3.8 |

에이전트에 적힌 Next.js 16.5, React 19.3, Tailwind CSS 4, zod 4, TanStack Table v9는 이미 최신 계열입니다. 바꿀 곳은 `prd-generator`와 Context7 호출의 `version` 값입니다.

**TypeScript 7 주의**: `typescript` 패키지로 바로 설치하면 Next.js의 ESLint 설정 로딩이 실패합니다(`typescript-eslint`는 6.1 미만만 지원). Next.js 문서의 병행 설치 방식을 써야 합니다.

## A. 바로 고칠 것

### A1. git 명령어 (`.claude/commands/git/`), 가장 급함

`allowed-tools`는 도구를 제한하는 설정이 아니라 **승인창 없이 실행**하게 하는 설정입니다(skills 문서).

| 위치 | 지금 확인 없이 되는 것 | 바꿀 내용 |
|---|---|---|
| `merge.md:9,12-14` | `git reset --hard`, `git checkout -- .`, `git stash clear`, `git branch -D` | 네 줄 삭제 |
| `pr.md:5-8,12` | `gh pr merge`, `gh api`(삭제 포함), `gh repo delete`, `git push --force`, `git branch -D` | `:6-8,12` 삭제. `:5`는 `gh pr view:*`, `gh pr list:*`로 좁힘 |
| `branch.md:5-7,9` | `git branch -D`, `git checkout`, `git switch --discard-changes`, `git stash drop` | 네 줄 삭제 |
| `merge`, `pr`, `branch` 앞머리 | Claude가 알아서 호출 가능 | `disable-model-invocation: true` 추가 |

삭제해도 명령은 그대로 쓸 수 있고, 실행 승인은 평소 권한 설정을 따릅니다.

### A2. `dev/code-reviewer.md`

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:3`, `:10` | 특정 스타터킷 전용으로 적혀 있음 | "프로젝트의 `CLAUDE.md` 규칙과 설치 버전 기준" |
| `:44-127` | 특정 스택(Next.js, `base-nova`, zod 4 등)의 규칙을 모든 프로젝트에 적용 | 항목은 유지하고 앞에 "프로젝트가 해당 기술을 쓸 때만 적용" 추가 |
| `:72`, `:75-79` 등 | 다크모드를 지원한다고 가정 | "프로젝트가 다크모드를 지원할 때만 검사" |

### A3. `dev/ui-markup-specialist.md`

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:45`, `:301` | `onClick={() => {}}` 자리표시자. 서버 컴포넌트에서 넘기면 오류(Next.js 문서) | 핸들러는 `'use client'` 파일에만, 아니면 TODO 주석 |
| `:532` ↔ `:186` | "최신 문서를 프로젝트 가이드보다 우선" ↔ "프로젝트 규칙 우선" 모순 | `:532`를 "프로젝트 규칙 우선, API 사용법은 최신 문서로 확인"으로 |
| `:16`, `:36`, `:321` | "new-york" 스타일 고정 | "`components.json`의 style을 따름" |
| `:31`, `:39` | `docs/guides/*.md`를 반드시 있는 것처럼 참조 | "있으면 읽고, 없으면 `CLAUDE.md`와 기존 컴포넌트 패턴" |
| `:64`, `:373`, `:435`, `:485` | 옛 Context7 도구 `get-library-docs` | `query-docs(libraryId, query)` |
| `:62`, `:372-374` | Radix를 전제 | 예시는 두고 "Radix인지 Base UI인지 먼저 확인" 추가 |
| `:233`, `:412` | "라이트 고정" 결정과 "견적서" 예시가 들어 있음 | "다크모드를 지원하면 다크 화면도 확인", 중립적인 예시로 교체 |

### A4. `docs/prd-generator.md`

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:85`, `:239`, `:261`, `:275`, `:279-281`, `:291-293` | 옛 버전을 "최신"으로 고정(Next.js 15, React 19) | Next.js 16.5, React 19.3, Tailwind CSS 4.3으로 교체. "작성 시 더 새 버전이 있으면 그 버전" 추가 |
| `:240` | TypeScript 5.6+ | TypeScript 7.1로 교체하고 ESLint용 병행 설치 안내 한 줄 추가 |
| `:80` ↔ `:220` | "타입 없이 필드명만" ↔ 템플릿에는 타입 열 | 템플릿에 맞춰 지시를 수정 |
| `:90-266` | 중첩된 백틱 3개 때문에 템플릿 구조가 깨짐 | 바깥 울타리를 백틱 4개로 |

### A5. `commands/docs/update-roadmap.md`

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:23`, `:81`, `:128` | "12개 Task" 고정 | "파일에서 세어 계산" |
| 업데이트 규칙·예시 | 표기를 고정해 두어 기존 로드맵과 어긋날 수 있음 | "현재 파일의 형식을 따르고, 진행 표가 있으면 함께 갱신" |
| `:13`, `:138` | `/update-roadmap` | `/docs:update-roadmap` |
| `:94`, `:106`, `:143` | 예시에 "견적서"가 들어 있음 | 중립적인 예시로 교체 |
| `:3` | `Read(…:*)`, `Edit(…:*)`. `:*`는 Bash용 표기(permissions 문서) | `:*` 제거 |

### A6. `dev/development-planner.md`

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:3` ↔ `:8` | 설명은 "생성·갱신"인데, 갱신할 때 기존 파일을 먼저 읽으라는 말이 없음 | "`ROADMAP.md`가 있으면 먼저 읽고 Task 번호와 완료 표시를 유지하며 수정" |
| `:103-161` | Phase 1~4 템플릿이 고정 | "PRD·프로젝트 지침에 정한 순서가 있으면 그것을 우선" |

### A7. `CLAUDE.md` (이 프로젝트 전용 파일)

| 위치 | 문제 | 바꿀 내용 |
|---|---|---|
| `:136-139` | "위 개발 가이드 문서들"이 가리키는 대상이 없고, 검증 순서와 중복 | 블록 삭제 |

140줄로 공식 권장(200줄 이하) 안입니다.

### A8. 작은 것

| 위치 | 바꿀 내용 |
|---|---|
| `commit.md:20` | `/commit` → `/git:commit` |
| `nextjs-app-developer.md:134`, `:472` | Context7 `version: '16.5.0'` → `'16.5.3'` |
| `nextjs-supabase-expert.md:226` | 서브 에이전트는 질문 도구를 못 씀(sub-agents 문서). "사용자에게 확인" → "만들지 말고 필요한 이유를 보고" |
| `docs/prd-validator.md` 앞머리 | 읽기 전용인데 도구 제한이 없음 → `disallowedTools: Write, Edit, NotebookEdit` |

## B. 선택: 분량·동작 변경

| 번호 | 대상 | 내용 |
|---|---|---|
| 1 | `nextjs-app-developer.md:926-1019`, `:1316-1320` | 교육 플랫폼 전용 구조·체크리스트 삭제(범용에 맞지 않음) |
| 2 | 같은 파일 | "Sequential Thinking 필수" 완화, 모든 경로 `loading.tsx` → 필요한 경로만, 하드코딩 색 → 테마 토큰 |
| 3 | `code-reviewer.md` | 정확성·요구사항에 영향 있는 지적 위주로 보고(best-practices 문서) |
| 4 | `git/merge.md`, `pr.md`, `branch.md` | 실제로 없는 옵션과 일반 Git 설명 삭제 |
| 5 | 에이전트 `description` 8개 | 예시를 본문으로 이동. 경고 기준(15,000토큰)보다 작아 급하지 않음 |
| 6 | `CLAUDE.md`의 긴 문단 | `.claude/rules/*.md`의 `paths:`로 분리 |

## 그대로 두어도 되는 것

- `starter-optimizer`: 지시가 자세하지만 파일을 지우는 작업이라 적절합니다.
- `nextjs-supabase-expert`: Supabase 도구 이름과 주요 인자가 현재 도구와 맞습니다.
- 에이전트의 `sonnet`·`opus` 별칭, `code-reviewer`의 `tools` 제한.

## 승인 후 작업

- **A만** 수정합니다. B는 번호를 말씀해 주시면 추가합니다.
- `CLAUDE.md`와 `.claude/`만 고치고 `src/`는 건드리지 않습니다. 커밋은 하지 않습니다.
- 이 프로젝트의 설치 패키지는 올리지 않습니다(설치: Next.js 16.5.0, TypeScript 5). 업그레이드는 별도 작업입니다.
- 에이전트 수정 원칙 메모에 "버전은 지우지 말고 최신으로"를 덧붙입니다.

## 확인 방법

- `.claude/`에서 `new-york|get-library-docs|TypeScript 5|16\.5\.0|12개`를 검색해 0건인지 확인
- `Next\.js 15`는 "15 이하는 이전 이름" 같은 버전 차이 설명만 남는지 확인
- 에이전트의 `git diff`에 이 프로젝트 고유 표현이 새로 들어가지 않았는지 확인
- 새 세션에서 `git:merge`, `git:pr`, `git:branch`가 자동 호출 목록에서 빠졌는지 확인
