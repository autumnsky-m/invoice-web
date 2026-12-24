# 서브 에이전트 2개의 오래된 정보 갱신

## Context

`nextjs-supabase-expert`와 `nextjs-app-developer`는 Next.js 15.5.3과 예전 MCP 도구를 기준으로 쓰여 있어, 없는 도구를 부르거나 폐기된 방식으로 코드를 만들 수 있습니다.

**두 에이전트는 다른 프로젝트에서도 쓰는 범용 에이전트입니다.** 작업 흐름, 구성, 예시, 다루는 기능의 범위는 그대로 두고 **버전, API, MCP 정보만** 최신으로 바꿉니다. invoice-web의 결정(Google 로그인, 라이트 고정, 폴더 구조 등)은 넣지 않습니다.

근거: Next.js 16.5 공식 문서, Supabase·shadcn·Claude Code 공식 문서, 지금 연결된 MCP 도구의 실제 형식.

## 1. `.claude/agents/nextjs-supabase-expert.md`

### Next.js

| 지금 | 최신 |
| --- | --- |
| 15.5.3, "Next.js 15" 표기 | 16.5, "Next.js 16" |
| 미들웨어, `lib/supabase/middleware` | `proxy.ts`(`app`과 같은 위치), `lib/supabase/proxy`의 `updateSession()`. 16에서 이름이 바뀜 |
| `params` 동기 접근은 오류 | 16에서 완전히 제거됨. `PageProps<"/x">` 전역 타입도 쓸 수 있음을 한 줄 추가 |
| `🔄 NEW` 표시가 15의 기능 | 16의 기능으로 갱신: Cache Components(`use cache`), `updateTag`·`refresh`, Turbopack 기본 사용. 기존 항목(`after`, Streaming 등)은 표시만 떼고 유지 |
| `unauthorized`/`forbidden` | 유지. 아직 실험 기능이라 `experimental.authInterrupts`가 필요함을 표시 |
| `fetch`의 `revalidate`·`tags` | 유지. `revalidateTag`는 두 번째 인자(`"max"`)가 필요하고, 서버 액션에서는 `updateTag`를 쓰는 점 추가 |
| `optimizePackageImports`에 `lucide-react` | `lucide-react`는 기본 적용이므로 다른 패키지 예시로 교체 |

### Supabase

| 지금 | 최신 |
| --- | --- |
| `getClaims()` 앞에 코드 금지, 쿠키 복사 | 유지. `setAll(cookiesToSet, headers)`로 받은 캐시 헤더도 응답에 넣기, 서버에서 `getSession()`을 믿지 않기 추가 |
| 환경 변수 확인 | 키 이름을 현재 방식(`sb_publishable_`, `sb_secret_`)으로 안내 |
| RLS 정책 확인 | 유지. 새 테이블은 Data API에 자동으로 공개되지 않으므로 GRANT도 필요한 점 추가 |
| Realtime 세 방식 | 유지. DB 변경 알림은 Broadcast를 권장한다는 공식 안내 추가 |
| 개발 브랜치, 이미지 변환 | 유지. Pro 요금제부터 가능하고, 브랜치는 비용이 생기므로 만들기 전에 확인하도록 추가 |

### MCP와 도구

| 지금 | 최신 |
| --- | --- |
| `mcp__supabase__*` | `mcp__plugin_supabase_supabase__*`(지금 쓰는 플러그인 방식). `.mcp.json`에 직접 등록한 프로젝트에서는 `mcp__supabase__*`가 된다는 안내 추가 |
| 인자 없이 호출하는 예시 | `project_id` 등 필수 인자 추가 |
| `get_logs({ service })` | 없어짐 → `query_logs`(SQL로 조회, 한 번에 24시간까지) |
| `get_advisors` | 동작은 하지만 폐기 예정 → `get_issues`를 기본으로 |
| `search_docs` | GraphQL 쿼리 형식 |
| `mcp__context7__get-library-docs` | `mcp__context7__query-docs` |
| "Task 도구" | "Agent 도구"로 이름이 바뀜 |
| shadcn "new-york 스타일" | 새 프로젝트의 기본이 Base UI로 바뀜. `components.json`의 `style`을 확인해 맞추도록 수정 |

**그대로 두는 것:** 이메일·소셜·전화·비밀번호 없는 로그인, CAPTCHA, `next-themes` 다크 모드, Realtime, 작업 프로세스 6단계, 품질 기준, 커뮤니케이션 방식, 예시 상황.

## 2. `.claude/agents/dev/nextjs-app-developer.md`

| 지금 | 최신 |
| --- | --- |
| 15.5.3 표기 전체 | 16.5 |
| `middleware.ts`(예시에서는 `app/` 안에 위치) | `proxy.ts`, `app`과 같은 위치 |
| `error.tsx`·`global-error.tsx`의 `reset`, `error: Error & {…}` | `retry`, `error: unknown` |
| `get-library-docs`와 예전 인자(`topic`, `tokens`) | `query-docs`(`libraryId`, `query`, `version`). `resolve-library-id`에 `query` 추가 |
| Sequential Thinking의 `stage` 인자 | 현재 도구에 없으므로 제거 |
| `mcp__sequential -` 줄바꿈으로 깨진 도구 이름 | 올바른 이름으로 복구 |
| `next/image`의 `priority` | `preload` |
| `@stats`에 `default.tsx` 없음 | 추가(16부터 없으면 빌드 실패) |
| 클라이언트에서 `params`를 `useEffect`로 처리 | `use(params)` |
| `no-store`와 `revalidate`를 함께 쓴 예시 | 둘 다 무시되므로 하나만 사용. `use cache` 방식도 소개 |
| 서버에서 `fetch('/api/…')` | 절대 주소로 수정 |
| 없는 문서 `docs/guides/nextjs-15.md`, `project-structure.md` | Next.js에 포함된 문서(`node_modules/next/dist/docs/`) |
| 닫히지 않은 코드 블록, 지원하지 않는 색상 `skyblue` | 복구, `cyan` |

**그대로 두는 것:** 6단계 프로세스, 시나리오, 교육 플랫폼 예시, `loading.tsx`를 포함한 파일 구성, 체크리스트, 응답 형식.

## 3. 두 파일에 공통으로 한 줄씩 추가

- 작업 전에 `package.json`의 실제 버전과 그 버전의 문서를 확인합니다. 다음 버전이 나와도 덜 낡게 하기 위해서입니다.
- 프로젝트의 `CLAUDE.md`·`AGENTS.md` 규칙이 이 문서보다 우선합니다. 프로젝트마다 다른 결정은 여기에 맡기고 에이전트는 범용으로 둡니다.

## 실행 순서

1. 3단계 계획 파일을 되돌리고 이 계획을 따로 보관합니다.
2. 두 에이전트를 고칩니다. 이름, 위치, `model`은 바꾸지 않습니다.
3. 아래 방법으로 확인하고 보고합니다. 커밋은 요청하실 때 합니다.

`.codex/agents/`와 다른 에이전트는 건드리지 않습니다. `ui-markup-specialist`에도 예전 도구 이름(`get-library-docs`)이 남아 있어, 요청하시면 같은 기준으로 고치겠습니다.

## 확인 방법

| 대상 | 방법 |
| --- | --- |
| 과거 정보 | `15.5`, `middleware`, `reset`, `get-library-docs`, `get_logs`, `stage:`, `skyblue` 등을 검색해 변경 안내 문장 외에는 없는지 확인 |
| 도구 이름과 인자 | 적힌 모든 `mcp__` 이름과 예시의 인자를 실제 도구 형식과 대조 |
| 범용성 | 추가한 내용에 invoice-web 전용 이름, 경로, 결정이 없는지 확인 |
| 흐름 유지 | 수정 전후의 제목 목록을 비교해 빠지거나 순서가 바뀐 절이 없는지 확인 |
| 형식 | 머리말(YAML) 해석, 코드 블록의 여닫음, 예시 코드의 문법 검사 |

문서만 바뀌므로 `build`와 `code-reviewer`는 실행하지 않습니다.

---

# Codex용 에이전트 만들기


## Context

방금 고친 `nextjs-supabase-expert`는 Claude Code에서만 쓸 수 있습니다. Codex에서도 같은 역할을 하도록 `.codex/agents/`에 만듭니다. 다른 일곱 에이전트는 이미 Codex 사본이 있습니다. 그중 `nextjs-app-developer`는 이번에 Claude 원본에서 고친 내용 일부가 빠져 있어 함께 맞춥니다.

두 파일 모두 **범용**입니다. 역할, 작업 흐름, 다루는 기능은 Claude 원본과 같게 하고 invoice-web의 결정은 넣지 않습니다.

## OpenAI 공식 문서에서 확인한 작성법

2026-12-24에 아래 문서를 원문으로 읽었습니다.

| 공식 문서의 내용 | 이 작업에 반영하는 방법 | 출처 |
| --- | --- | --- |
| `.codex/agents/`에 에이전트마다 TOML 파일 하나. `name`, `description`, `developer_instructions`가 필수 | 세 항목으로 작성. 파일 이름과 `name`을 같게 함 | ① |
| 좋은 에이전트는 역할이 좁고 분명하며, 옆길로 새지 않게 하는 지시가 있음. 공식 예시는 지시문이 3~5줄 | 맡는 일과 맡지 않는 일을 맨 앞에 적고, 원본의 반복을 줄임 | ① |
| `description`은 언제 이 에이전트를 쓸지 알려 주는 안내 | 하는 일과 맡길 상황을 함께 적음 | ① |
| MCP, 샌드박스, 승인 방식은 파일에 적어도 적용되지 않고 상위 세션을 따름 | 넣지 않음. 이미 설치하신 도구를 그대로 사용 | ① |
| `model`과 추론 강도를 비우면 상위 세션의 값을 사용 | 비워 둠. Claude 원본의 `sonnet`은 옮기지 않음 | ① |
| 직접 요청하거나 `AGENTS.md`·스킬이 지시할 때 에이전트를 실행 | 사용할 때 붙여 넣을 요청 문장을 보고에 포함 | ① |
| 폴더마다 지침 파일을 하나만 자동으로 읽고 `AGENTS.md`가 우선 | `CLAUDE.md`는 자동으로 읽지 않으므로, 있으면 직접 읽으라고 지시 | ② |
| 목표, 맥락, 제약, 완료 기준을 적으면 결과가 안정적임 | 이 네 가지를 지시문의 뼈대로 사용 | ③ |
| 넓은 의미의 형식·코딩 스타일 지시는 줄여 보고, 꼭 필요한 규칙만 남김 | "가독성 우선" 같은 일반론은 빼고 버전, 보안, 도구 규칙은 유지 | ④ |
| 확인 방법을 정해 주고, 일부가 막히면 나머지를 끝낸 뒤 못한 부분과 이유를 설명하게 함 | 완료 기준과 막혔을 때의 처리로 추가 | ④ |

출처: ① [Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) ② [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) ③ [Best practices](https://learn.chatgpt.com/guides/best-practices) ④ [Using GPT-6.3](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra.md) (설정하신 Codex 모델의 안내)

`developer_instructions`의 길이 제한과 MCP 도구가 모델에 보이는 정확한 이름은 공식 문서에서 찾지 못했습니다. 그래서 도구는 "Supabase MCP의 `list_tables`"처럼 적고, 실제 이름은 연결된 명세를 따르게 합니다.

## 1. 새로 만들기: `.codex/agents/nextjs-supabase-expert.toml`

`description`은 이렇게 씁니다.

> Next.js App Router와 Supabase로 기능을 구현하고 문제를 해결합니다. 로그인·세션, `proxy.ts` 라우트 보호, 데이터베이스 설계와 마이그레이션, RLS, 실시간, 스토리지, 캐싱 작업이나 Supabase 연결 오류에 사용합니다.

지시문은 원본의 순서를 따르되 다음과 같이 구성합니다.

| 절 | 내용 | 원본과의 차이 |
| --- | --- | --- |
| 역할과 범위 | 맡는 일, 맡지 않는 일, 요청하지 않은 파일은 그대로 둠 | 새로 추가 |
| 시작 전 확인 | `AGENTS.md`·`CLAUDE.md`, `package.json` 버전, 설치된 Next.js 문서 | Codex에 맞게 수정 |
| Next.js 규칙 | 비동기 요청 API, 서버 컴포넌트, Suspense, `proxy.ts`, 캐시 예시 | 유지 |
| Supabase 규칙 | 클라이언트 세 종류, 키 종류, GRANT와 RLS, 인증, 실시간, 스토리지 | 유지 |
| MCP 도구 | 도구별 용도와 필수 인자를 표 하나로 정리 | 세 곳에 반복되던 목록을 통합 |
| 작업 순서 | 원본의 6단계 | 유지 |
| 안전 경계 | 대상 프로젝트 확인. 데이터 삭제, 운영 DB 변경, 비용이 드는 브랜치 생성은 요청에 없으면 실행하지 않고 상위 에이전트에 확인 | 흩어진 내용을 모아 보강 |
| 문제 해결 | 증상별 확인 순서와 로그 조회 예시 | 유지 |
| 완료 기준과 보고 | 프로젝트의 검사 명령 통과, 보안·성능 점검, 실행하지 못한 확인과 이유 | 품질 목록을 통합 |

길이는 원본 558줄의 절반 정도를 예상합니다. 기능과 규칙은 빼지 않고 반복과 일반론만 줄입니다.

## 2. 맞추기: `.codex/agents/nextjs-app-developer.toml`

이미 쓰고 계신 파일이므로 구성은 바꾸지 않고 빠진 것만 고칩니다.

- 병렬 라우트 `@stats`에 `default.tsx` 추가(16부터 필수)
- 클라이언트의 `params`를 `useEffect` 대신 `use(params)`로 처리
- `no-store`와 `revalidate`를 함께 쓴 예시, 서버의 상대 주소 `fetch` 수정
- 새 캐시 방식(`use cache`, `updateTag`, `revalidateTag`의 두 번째 인자)과 `proxy.ts` 설명 추가, 이미지는 `preload`
- 첫 안내에서 이 프로젝트만의 설명(`base-nova`, `loading.tsx`를 만들지 않음 등)을 빼고, 프로젝트 규칙 파일을 우선하라는 문장으로 교체

나머지 여섯 사본, `AGENTS.md`, `~/.codex/` 설정은 건드리지 않습니다.

## 실행 순서

1. 이 계획을 `docs/plans/agents-latest-version.md` 뒤에 이어 붙이고, 이 파일은 커밋된 3단계 계획으로 되돌립니다.
2. 새 에이전트를 만들고 기존 사본을 맞춥니다.
3. 아래 방법으로 확인하고 보고합니다. 커밋은 요청하실 때 합니다.

## 확인 방법

| 대상 | 방법 |
| --- | --- |
| 형식 | TOML 해석기로 읽어 필수 항목 세 개와 공식 문서에 없는 항목이 없는지 확인. 해석기(`smol-toml`)는 프로젝트가 아닌 임시 폴더에 설치 |
| Codex 적합성 | `mcp__`, "Agent 도구", `sonnet` 등 Claude 전용 표현이 없는지 검색 |
| 빠진 규칙 | Claude 원본의 규칙을 절별로 대조해, 뺀 내용이 반복이나 일반론뿐인지 확인 |
| 예시 코드 | 코드 블록의 여닫음과 TypeScript 문법 검사, 정규식의 `\\`가 보존되는지 확인 |
| 범용성 | invoice-web의 이름, 경로, 결정이 없는지 검색 |
| 실제 실행 | Codex는 제가 실행하지 않습니다. 새 Codex 세션에서 붙여 넣을 확인 문장을 드립니다 |
