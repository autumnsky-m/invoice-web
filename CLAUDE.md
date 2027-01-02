# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 프로젝트

**견적서 작성·발행 웹앱** — 운영자가 웹에서 견적서를 작성·수정·관리하고, 발행한 링크로 고객이 로그인 없이 확인하고 PDF로 내려받는 MVP. 저장과 로그인은 Supabase를 씁니다. 개발은 화면(UI/UX) → 기능(시험용 저장소) → Supabase 연동 → 배포 → AI 순서로 하며, 단계를 앞당기지 않습니다.
상세 요구사항은 `docs/PRD.md`에 있습니다. 기능을 구현하거나 요구사항 판단이 필요할 때 읽습니다.
개발 순서와 진행 상태는 `docs/ROADMAP.md`의 Task로 관리합니다. 작업을 시작하거나 끝낼 때 해당 Task를 확인하고 상태를 갱신합니다.

## 명령어

| 명령어 | 용도 |
|---|---|
| `npm run dev` | 개발 서버 (http://localhost:3000, Turbopack) |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint (flat config, `eslint-config-next` core-web-vitals + typescript) |
| `npm run typecheck` | `next typegen && tsc --noEmit` — 경로 타입 생성 후 타입 검사 |
| `npm run test:run` | Vitest 1회 실행 (`npm run test`는 감시 모드) |
| `npx vitest run src/lib/format.test.ts` | 테스트 파일 하나만 실행 (`-t "이름"`으로 케이스 지정) |
| `npm run format` / `format:check` | Prettier 적용 / 검사 |
| `npm run check-all` | `typecheck` → `lint` → `format:check` → `test:run`을 순서대로 실행 |
| `npx shadcn@latest add <name>` | shadcn 컴포넌트 추가 → `src/components/ui/` |

변경 검증 순서: `typecheck` → `lint` → `format:check` → `test:run` → `build`. 화면 동작은 Playwright MCP(`.mcp.json`)로 확인합니다.

- 테스트: Vitest, `node` 환경, 대상 옆에 `*.test.ts`(`vitest.config.mts`의 `include: src/**/*.test.{ts,tsx}`). 컴포넌트 렌더링 테스트 도구(jsdom·Testing Library)는 아직 없습니다.
- 포맷: 세미콜론 없음, 큰따옴표, `trailingComma: es5`. `prettier-plugin-tailwindcss`가 `className`과 `cn()`·`cva()` 안의 클래스를 정렬합니다. 마크다운은 포맷 대상에서 제외. 줄바꿈은 `.gitattributes`로 LF 고정.
- 환경 변수는 `.env.example`에 설명과 함께 추가합니다(`.gitignore`가 이 파일만 예외로 허용).
- Claude Code 훅: `.claude/settings.json`의 `Notification`(permission_prompt)·`Stop` 훅이 `.claude/hooks/slack-notify.mjs`로 Slack 알림을 보냅니다. `SLACK_WEBHOOK_URL`은 OS 환경 변수 → `.env.local` → `.env` → `~/.claude/.env` 순으로 찾고, 없으면 아무 동작도 하지 않습니다. Next.js 앱은 이 값을 쓰지 않습니다(사용법은 README).

### 코드 리뷰 (구현 완료 후 필수)

코드 구현·수정을 마치고 위 검증 순서를 통과하면 `code-reviewer` 서브에이전트(`.claude/agents/dev/code-reviewer.md`)를 실행해 변경분을 검토합니다. 문서·설정만 바뀐 경우는 생략합니다.

- 🔴 Critical 항목은 수정한 뒤 다시 검증합니다.
- 사용자에게는 Critical·Warning 건수, 수정한 항목, 남겨 둔 항목과 그 이유를 보고합니다.

### 스타터킷 정리 (프로젝트 시작 시)

PRD(`docs/PRD.md`)가 정해지면 `starter-optimizer` 서브에이전트(`.claude/agents/dev/starter-optimizer.md`)로 스타터킷을 이 프로젝트의 기반으로 바꿉니다. PRD에 없는 예제·데모를 걷어내고, 필수 레이아웃과 사이트 이름·설명을 PRD에 맞게 고치고, PRD의 정리 표가 지시한 정적 화면(예: 안내 페이지, 오류 문구)까지 반영한 뒤 README·CLAUDE.md를 PRD 기반 문서로 정리합니다. shadcn `ui/`·설치된 패키지·다크모드 같은 기반은 남기고, 새 브랜치에서 검증까지 마친 뒤 보고서를 `docs/setup/`에 저장합니다(커밋은 하지 않음).

- 지우지 않고 계획만 보려면 위임할 때 "진단만"이라고 적습니다.
- 정리가 끝나면 위 코드 리뷰 절차대로 `code-reviewer`를 실행합니다.

## 버전 주의 (학습 데이터와 다름)

- **Next.js 16.5 / React 19.3**: 코드 작성 전 `node_modules/next/dist/docs/`의 해당 가이드를 먼저 읽습니다.
  - `error.tsx`·`global-error.tsx`의 props는 `{ error, retry }` (예전 `reset` 아님).
  - `LayoutProps<"/">`, `PageProps<"/x">`는 import 없이 쓰는 전역 타입입니다.
  - `reactCompiler: true` — `useMemo`/`useCallback` 수동 메모이제이션은 보통 불필요합니다.
  - `typedRoutes: true` — `<Link href>`·`router.push()`는 실제 페이지 주소만 허용합니다. 주소를 담는 타입은 `string` 대신 `import type { Route } from "next"`를 쓰고, 동적으로 조합한 문자열만 `as Route`로 지정합니다. 새 페이지를 만든 직후 타입 오류가 나면 `npm run typecheck`(typegen 포함)를 다시 실행합니다.
  - 보안 헤더·`poweredByHeader: false`는 `next.config.ts`에서 관리합니다.
- **Tailwind CSS 4**: `tailwind.config` · PostCSS 설정이 없습니다. `next.config.ts`의 Turbopack 규칙(`@tailwindcss/turbopack` 로더)으로 CSS를 처리하고, 테마는 `src/app/globals.css`의 `@theme inline` + `:root`(라이트) / `.dark`(다크) 변수로 관리합니다.
- **shadcn/ui `base-nova` 스타일 (Radix가 아닌 Base UI 기반)**:
  - `asChild` 대신 `render` prop: `<DialogTrigger render={<Button variant="outline" />}>열기</DialogTrigger>`
  - 버튼 모양 링크는 Button으로 감싸지 말고 `<Link className={buttonVariants({ variant: "outline" })}>`로 스타일만 입힙니다.
- **TanStack Table v9**: 사용할 기능을 `tableFeatures({...})`로 명시 등록하고, 이 객체는 컴포넌트 밖에 둬 참조를 고정합니다. 예제: `git show b075f41:src/components/sections/dashboard/data-table-columns.tsx` (스타터킷 원본)
- **zod 4** + `@hookform/resolvers`. 폼은 `Controller` + `Field`/`FieldLabel`/`FieldError` 조합으로 만듭니다. `src/components/forms/login-form.tsx`와 `supplier-fields.tsx`를 참고합니다.
- `cn()`은 직접 구현이 아니라 `cn` 패키지를 재수출한 것입니다 (`src/lib/utils.ts`). 메뉴 활성 판정은 같은 파일의 `isActivePath(pathname, href)`를 씁니다(하위 경로 포함).

## 아키텍처

### 라우트와 레이아웃

공통 루트에 Noto Sans KR과 전역 설정을 두고 `src/app/` 아래 라우트 그룹으로 화면 틀을 나눕니다. 그룹 이름은 주소에 나타나지 않습니다.

- `(operator)`의 프로젝트·견적 작성·공급자 정보에서 `SidebarProvider`가 `sidebar_state` 쿠키를 읽은 초기값을 사용합니다. `SidebarInset`이 main을 렌더링합니다. 메뉴 토글은 프로젝트·공급자 정보의 `OperatorPageHeader`와 작성 화면의 `EditorHeader`에 있습니다. `NewQuoteButton`은 상단과 사이드바가 요청 상태를 공유합니다. 한 번 누르면 서버가 손대지 않은 내 빈 견적을 다시 열거나(`open_new_quote`, 이 브라우저에 복구본이 있는 견적은 제외) 미분류 견적 한 건을 만들고 반환된 주소로 이동합니다.
- `(operator)/quotes/[id]/page.tsx`는 UUID를 검사하고 `requireMember()` 후 `quoteStore.getEditor`로 조회합니다. 잘못된 ID와 없는 견적은 `notFound()`로 처리하며, 휴지통에 있으면 복원 안내만 전달합니다. `QuoteEditorSession`은 처음 받은 값을 유지해 다른 회원의 작업으로 서버가 다시 그려져도 입력이 남게 하고, 내가 발행·발행 취소한 경우에만 화면을 새로 엽니다. `QuoteEditor`에는 `quoteFormSchema`로 추린 본문과 식별자·상태·수정 시각·문서번호·별칭을 전달합니다. 공급자는 작성 중에는 공통 정보, 발행 후에는 발행 당시 사본을 전달합니다.
- `/quotes`는 `quoteStore.listProjects()`로 직접 만든 폴더의 이름·생성 식별자와 첫 안 총계·별칭·복제본 표시를 포함한 목록을 함께 읽습니다. `QuotePreviewProvider`는 폴더 탐색과 새 견적의 행사명 제안을 관리합니다. 폴더 주소에는 임의 식별자를 쓰고 이름은 같은 탭의 `sessionStorage`에서 복구합니다.
- `/trash`는 `quoteStore.listTrash()`에서 받은 묶음, 활성 폴더명과 서버 시각으로 그립니다. PostgreSQL 함수가 이동·복원·영구 삭제와 만료를 처리합니다. 발행 중인 견적을 포함한 폴더는 이동할 수 없습니다. 서버는 720시간이 지난 묶음을 조회 및 복원에서 제외하고 예약 작업으로 정리합니다.
- `lib/quote/projects.ts`에서 공백을 정리한 행사명으로 견적을 묶습니다. 폴더에서 새 견적을 시작하면 행사명만 미리 채우고 상단 임시저장·발행 성공 시 분류합니다. 발행 중에도 수정 가능한 운영자용 별칭은 본문·상태·고객 화면·출력물과 분리합니다.
- 공급자 설정과 견적 작성 화면은 `quoteStore.getSupplier()`, `useSupplierForm`, `supplierSchema`와 공통 입력 칸을 사용합니다. 사업자 등록번호·전화·팩스는 숫자와 하이픈, 빈칸을 허용합니다.
- 견적 작성 화면은 `lib/quote/groups.ts`로 구분을 정리하고 `lib/quote/calculate.ts`로 금액을 계산합니다. 사용자 결정에 따라 이 부분은 화면 검토 단계부터 동작합니다.
- `(public)`은 안내·가입·로그인·이메일 인증 안내·가입 상태·비밀번호 찾기와 재설정·고객 견적서에 `PublicShell`을 적용합니다. 그룹 밖에 있는 루트 `not-found.tsx`·`error.tsx`는 직접 같은 틀을 사용합니다. `(public)/not-found.tsx`에서는 머리글과 바닥글이 겹치지 않도록 `InvalidLink` 본문만 공유합니다.
- 고객 견적서 페이지는 서버 전용 `quoteStore.getCustomerQuote(token)`에서 `ok | notFound | error`를 받아 공개용 `CustomerQuote`만 `components/sections/customer-quote/`에 전달합니다. 안이 둘 이상일 때만 탭을 표시합니다. `lib/quote/validity.ts`가 한국 날짜 기준 만료 여부를 판정합니다.
- `/q/[token]/pdf`는 같은 조회와 판정을 거쳐 현재 안만 `lib/quote-pdf/`에서 생성합니다. `plan`은 1부터 시작하며 생략하면 첫 안입니다. `lib/quote/files.ts`에 파일명과 다운로드 헤더 처리를 둡니다. `assets/fonts/pretendard/`의 글꼴과 사용 허가서를 빌드에 포함합니다.
- **고객이 보는 화면**에는 이동 메뉴를 두지 않습니다(PRD "메뉴 구조"). 로고도 `<Logo asLink={false} />`로 링크 없이 씁니다. 이동 메뉴는 로그인한 운영자 화면의 사이드바에만 둡니다. 테마 전환은 어디에도 두지 않습니다.
- 안내·찾을 수 없음·일반 오류·전역 오류 화면은 국문으로 작성하고 `StatusMessage`와 `ContactInfo`를 공유합니다. 안내에만 로그인 링크를 둡니다. 두 오류 화면은 `LoadError`로 다시 시도 기능을 제공하며 루트 레이아웃을 대체하는 `global-error.tsx`에는 글꼴·전역 스타일·검색 제외를 직접 적용합니다. 문의처는 Task 025에서 확정합니다.
- `loading.tsx`는 두지 않습니다. 로딩 화면이 먼저 전송되면 없는 링크도 404가 아닌 200으로 응답합니다(`node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md`의 Status codes).

루트 `layout.tsx`가 SEO 메타데이터(`title.template = "%s | 사이트명"`)와 `Providers`(Tooltip → sonner `Toaster`)를 감쌉니다. 테마는 `<html>`의 `light` 클래스와 `globals.css`의 `color-scheme: light`, `Toaster`의 `theme="light"`로 **라이트 고정**입니다. 새 전역 프로바이더는 `src/components/providers/providers.tsx`에 추가합니다. 루트 레이아웃이 실패하면 `global-error.tsx`가 자체 `<html>`로 대신 렌더링됩니다(프로바이더·헤더·푸터 없음).

로고 모양은 `components/common/logo.tsx`의 `LogoMark` 한 곳에서 관리합니다(지금은 lucide `FileText` 아이콘, 실제 로고가 정해지면 교체).

### 컴포넌트 계층 (위 계층만 아래 계층을 import)

```
L5 Page (app/**/page.tsx) → L4 sections/, forms/ → L3 layout/ · L2 common/ → L1 ui/
```

- `ui/`는 shadcn 원본 — 업무 로직을 넣지 않고 수정을 최소화합니다.
- `page.tsx`는 섹션 조립만 하고 로직은 아래 계층으로 내립니다.

### 설정이 한 곳에 모여 있음

- `src/config/site.ts` — 사이트 이름·설명·URL(`NEXT_PUBLIC_SITE_URL`). 메타데이터·헤더·푸터·`sitemap.ts`·`robots.ts`가 참조합니다. 메뉴 설정은 없습니다.
- `src/config/breakpoints.ts` — Tailwind 기본값과 동일한 반응형 기준값.

**새 페이지 추가 시** 운영자·공개 그룹에 맞게 `page.tsx`를 만들고 운영자 페이지와 로그인에는 `metadata.title`을 지정합니다. 고객 견적서는 루트 사이트명만 사용합니다. noindex는 루트 `layout.tsx`의 `metadata.robots`가 모든 화면에 적용하므로(PRD F014) 페이지마다 넣지 않고, 공유 토큰이 들어가는 고객 링크를 `sitemap.ts`에 추가하지 않습니다.

### 데이터·검증

- `src/lib/validations/quote.ts`에 견적·안·품목·공급자의 Zod 스키마와 추론 타입을 둡니다. 공통 국문 라벨과 화면별 타입은 `src/lib/quote/`에서 관리합니다.
- `src/lib/quote-store/actions.ts`에서 생성·복제·임시저장·발행·발행 취소 및 폴더·별칭·공급자·휴지통 변경을 처리하고 성공 후 `revalidatePath`로 관련 화면을 갱신합니다. 별칭과 공급자를 저장해도 견적 본문의 수정 시각을 바꾸지 않습니다. 이동·영구 삭제 후 견적별 복구본을 정리합니다. 발행한 견적의 작성 화면에만 공유 경로를 넘깁니다. 테스트에서만 사용하는 회원 예시는 `tests/member-fixture.ts`에 둡니다.
- `useQuoteDraft`는 견적 ID별로 `use-local-storage-state`에 폼 값과 기준 수정 시각을 보관합니다. `src/lib/quote/draft.ts`에서 입력 구조와 ID를 확인합니다. 저장된 값과 같은 내용에는 복구 안내를 표시하지 않습니다. 발행한 견적에는 보관 뒤 저장본이 바뀐 경우에만 표시합니다. 저장본이 바뀐 뒤 불러온 내용은 원래 수정 시각을 유지하며 새 견적으로만 저장합니다. 상단 임시저장·발행 성공과 버리기 때 해당 복구본을 지웁니다. 로그아웃과 탈퇴 시 같은 브라우저의 복구본을 정리합니다.
- **저장은 `src/lib/quote-store/`의 함수로만** 합니다. 회원 권한으로 데이터베이스 함수를 호출하고, 제출할 때 읽어 둔 버전을 보냅니다. 버전 충돌 시 자동 재시도하지 않습니다. 고객 발행본 조회와 비공개 파일 처리는 서버 전용 클라이언트를 사용합니다.
- 저장하지 않은 입력이 있는 화면은 `use-unsaved-guard.ts`의 `useUnsavedGuard`로 알립니다. 운영자 화면에 이동 링크를 추가하면 `onNavigate={guardNavigation}`을 붙이고, 코드로 이동하기 전에는 `confirmLeave()`를 확인합니다. 다른 회원이 먼저 바꾼 별칭·공급자 정보는 덮어쓰지 않습니다.
- 함께 보는 회원과 저장 알림은 `use-quote-presence.ts`가 `quotes/[id]/presence` 경로를 10초마다 호출해 처리합니다. 서버 액션은 한 번에 하나씩 처리되어 저장을 늦추므로 쓰지 않습니다. 변경 판정은 `lib/quote/presence.ts`의 순수 함수입니다.
- 화면에서 서버 액션의 실패를 `.catch`할 때는 `lib/action-fallback.ts`의 `actionFallback`을 씁니다(`redirect()`는 그대로 전달).
- 저장·발행의 필수 칸(PRD "저장"·"발행")은 화면과 서버에서 같은 규칙으로 모두 검사합니다. 비어 있으면 저장하지 않고 빠진 칸을 팝업으로 알립니다.
- **Supabase**(연동 단계부터): 프로젝트는 `invoice-web` 하나만 씁니다. 같은 조직의 다른 프로젝트는 조회·변경하지 않고, MCP를 호출할 때마다 대상을 확인합니다. 접속 코드는 `src/lib/supabase/`에만 두고, 테이블·RLS·함수는 `supabase/migrations/`에 SQL로 남깁니다. 모든 테이블에 RLS를 켭니다. 견적·안·품목은 데이터베이스 함수 하나로 한 번에 저장합니다. `SUPABASE_SECRET_KEY`는 RLS를 건너뛰므로 서버 전용 코드(고객 링크 조회, 비공개 파일 관리, 정리 작업 호출)에서만 쓰고 `NEXT_PUBLIC_`을 붙이지 않습니다.
- **공간 격리**: 업무 자료는 회사·개인 공간(`public.companies`)별로 나눕니다. 새 업무 표에는 `company_id`와 제한 정책 `company_wall`을 두고, 로그인한 회원의 업무를 처리하는 `security definer` 함수는 전용 역할 `app_tenant` 소유로 바꿔 RLS를 받게 합니다(방법은 `supabase/migrations/*_company_tenancy.sql`). `auth`·`storage`를 읽거나 로그인 없이 부르는 함수만 postgres 소유로 남기고 직접 거릅니다. `supabase/tests/133_company_isolation.sql`이 두 공간의 격리와 이 규칙을 검사합니다.
- **홈과 알림**: 기본 로그인 목적지는 `/home`입니다. 홈과 알림은 로컬 앱과 화면·조회 코드를 공유하며 `lib/home-store/connection.ts`에서 회원을 확인합니다. 업무 화면의 종은 `my_notifications`로 요청·결과·내일 행사를 조회하고 `see_notifications`로 로그인한 본인의 확인 시각만 기록합니다. 승인은 웹 `/leave?tab=approve`에서만 합니다. 견적의 [일정에 추가]는 행사명·장소만 채웁니다.
- **일정**: `/schedule`은 `src/lib/schedule-store/`에서 회원 권한으로 `list_schedule`·`company_members`·`save_event`·`delete_event`를 부릅니다. `src/lib/schedule/`, `src/lib/validations/schedule.ts`, `src/components/sections/schedule/`은 로컬 앱 저장소(`agen.ai-local`)와 **같은 파일**이어야 합니다(웹의 `schedule-unavailable.tsx`, 로컬의 `schedule-offline.tsx`만 예외). 화면을 보는 동안 15초마다 다시 읽고(입력 창이 열려 있으면 멈춤), 읽지 못하면 마지막 내용을 남깁니다. 일정 저장·삭제는 입력이 사라지지 않게 `requireMember()`로 로그인 화면에 보내지 않고 `getViewer()`로 확인해 실패로 알립니다(권한은 DB 함수가 다시 확인).
- **연차**: `leave_settings`·`leave_members`·`leave_grants`·`leave_requests`는 RPC로만 읽고 쓰며 일수·잔여 계산도 DB 함수가 합니다. 분 단위로 저장합니다. 본인의 취소한 신청만 `delete_leave`로 지우며, `my_leave`는 올해 포함 최근 4개 연도의 신청을 줍니다. 회사 설정과 회사 휴일은 2단계 인증한 대표만, 입사일·일수·승인은 대표·관리자가 바꿉니다. 대표의 회사 설정 화면은 `/admin/leave`(`src/components/sections/leave-admin/`)입니다. 업무 화면 `/leave`(신청·내 내역·팀 휴가, 대표·관리자의 [직원 연차] 탭)는 `src/lib/leave-store/`를 씁니다. `src/lib/leave/`, `src/lib/validations/leave.ts`, `src/components/sections/leave/`, `src/hooks/use-online.ts`는 로컬 앱 저장소와 **같은 파일**이어야 합니다(웹의 `leave-unavailable.tsx`, 로컬의 `leave-offline.tsx`만 예외). 개인 공간에는 연차 메뉴와 `/leave`가 없습니다. 탈퇴·삭제한 회원의 기록은 `profiles` 트리거가 이름과 함께 `leave_archive`로 옮기고 3년 뒤 예약 작업이 지웁니다. 회사 공간을 삭제하면 함께 지웁니다.
- **가입과 공간 삭제**: 새 계정은 `/account/status`에서 `create_workspace`(회사·개인)나 `join_with_invite`로 시작하며 초대 없는 가입 신청은 없습니다. 초대 링크는 `/admin/users`에서 만듭니다. `close_company`는 사용과 고객 링크를 바로 막고, 30일 뒤 `private.expire_members`가 `private.purge_companies`를 실행합니다. **새 업무 표를 만들면 `purge_companies`의 삭제 목록에도 넣습니다.** 개인 공간에는 팀원·관리자 화면과 2단계 인증이 없습니다.
- 업무 공통 레이아웃에 본인 이름과 사진을 전달합니다. `/account/team`에서는 승인된 회원끼리 표시 이름·사진·역할을 조회합니다. `/admin`은 대표 관리자 자격과 Google OTP를 확인합니다. `src/lib/auth/recheck.ts`가 기존 세션과 분리한 Google 재로그인을 처리하고 DB에서 동일 사용자와 10분 이내 여부를 검증합니다.
- 내 계정의 표시 이름과 사진은 `MemberAvatar`와 회원 목록에 반영합니다. 가입 이름은 보존합니다. 사진은 `lib/profile-photo.ts`에서 검사하고 브라우저에서 자릅니다. 처리 이력은 회원 ID를 참조합니다. 승인 회원만 탈퇴할 수 있고 대표 관리자는 이관 완료 전까지 탈퇴할 수 없습니다. 탈퇴 시 이름·사진·로그인 정보를 지우고 ‘탈퇴한 회원’으로 표시합니다.
- `lib/member-retention.ts`에서 이용 중지 회원 삭제와 거절 신청의 즉시 영구 삭제를 구분합니다. 이용 중지만으로는 기한이 시작되지 않습니다. 탈퇴·거절 시점부터 720시간이 지나면 목록과 개인 식별자를 지우고 익명 이력과 회사 자료를 보존합니다. DB 정리와 비공개 파일·Auth 계정 삭제 재시도는 pg_cron과 `supabase/functions/member-cleanup`이 맡습니다.
- 대표 관리자만 `/admin`에서 관리용 회원 목록·이력 확인, 승인·중지, 관리자 지정·해제와 이관 요청을 수행합니다. 일반 관리자는 본인이 받은 이관 요청에만 내 계정에서 응답합니다. `private.member_change`와 `private.open_transfer`는 한 번에 한 건, 168시간 만료와 역할 변경을 검사합니다. 업무 영역에 관리자 메뉴나 링크를 두지 않습니다.
- 실제 인증 설정은 [설정 가이드](docs/GOOGLE_AUTH_SETUP.md)를 따릅니다. MVP의 가입·로그인은 Google만 지원하고 메일을 보내지 않습니다. 이메일 가입·비밀번호 화면은 지우지 않고 숨깁니다. 가입자 본인 확인과 회사 이용 승인을 구분합니다. 승인된 회원은 견적과 공급자 정보를 관리하고 인증 앱 2단계 인증을 마친 대표 관리자만 회원 관리를 합니다. 개발자 예외 키는 두지 않습니다. 로그인 확인은 `src/proxy.ts`에서 합니다(Next.js 16은 `middleware.ts`가 아님). `proxy.ts`만 믿지 않고 데이터를 읽고 쓰는 서버 코드에서도 로그인을 확인합니다.
- 금액은 계산 함수 하나(`src/lib/quote/`)로 구해 작성 화면·목록·고객 화면·PDF·Excel이 같이 씁니다. 총계는 저장하지 않습니다. 직접 연결한 내역만 항목을 공유합니다. 합계 제외, 내역별 직접 입력 금액, 자동 계산 순으로 적용합니다. Excel 내보내기는 직접 입력 금액을 고정하고 자동 계산에는 같은 규칙의 수식을 셀에 넣고 계산 함수의 결과를 함께 저장합니다.
- 발행한 견적은 발행 당시의 공급자 정보를 보관해 보여 줍니다(PRD "발행").
- `TODO` 주석은 실제 값(문의처·로고)을 연결할 위치입니다.
- 날짜만 필요한 값은 `"2026-12-07"` 형태 문자열로 두고 `lib/format.ts`의 `formatDate`로 표시합니다 (서버/브라우저 시간대 차이로 인한 hydration 불일치 방지).

## 라이브러리 선택 규칙 (중복 구현 금지)

훅·유틸을 직접 구현하지 말고 이미 설치된 라이브러리를 용도별로 **하나만** 씁니다.

| 상황 | 사용할 것 |
|---|---|
| 화면 크기·반응형 분기 | react-responsive `useMediaQuery` + `breakpoints` (모바일 여부는 `@/hooks/use-mobile`의 `useIsMobile`) |
| 새로고침 후 유지할 사용자 설정 | use-local-storage-state |
| 디바운스·클립보드·바깥 클릭·토글·타이머·이벤트 | usehooks-ts (`useDebounceValue`, `useCopyToClipboard`, `useOnClickOutside`, `useBoolean`, `useInterval` 등) |
| 클라이언트 전용 값 (hydration 안전) | usehooks-ts `useIsClient` |
| 폼 상태 / 토스트 / 날짜 | react-hook-form / sonner `toast` / date-fns (`ko` 로케일) |

usehooks-ts의 `useMediaQuery`·`useLocalStorage`는 위 전용 라이브러리와 겹치므로 사용하지 않습니다. `useIsMobile`은 shadcn `sidebar`가 이 이름으로 import하므로 이름을 바꾸지 않습니다.
