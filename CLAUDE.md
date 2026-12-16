# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 프로젝트

**견적서 열람·PDF 다운로드** — 발행자가 Notion에 입력한 견적서를 클라이언트가 가입 없이 웹에서 확인하고 PDF로 내려받게 하는 MVP.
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
- **zod 4** + `@hookform/resolvers`. 폼은 `Controller` + `Field`/`FieldLabel`/`FieldError` 조합으로 만듭니다. 예제: `git show b075f41:src/components/forms/login-form.tsx` (스타터킷 원본)
- `cn()`은 직접 구현이 아니라 `cn` 패키지를 재수출한 것입니다 (`src/lib/utils.ts`). 메뉴 활성 판정은 같은 파일의 `isActivePath(pathname, href)`를 씁니다(하위 경로 포함).

## 아키텍처

### 라우트와 레이아웃

지금은 라우트 그룹이 없습니다. 화면은 안내 페이지(`src/app/page.tsx`)와 루트 특수 화면(`not-found.tsx`·`error.tsx`·`global-error.tsx`)뿐이고, 견적서 보기·PDF 라우트는 PRD 구현 때 새로 만듭니다. `src/app/` 아래 괄호 폴더(라우트 그룹)는 URL에 나타나지 않고 레이아웃만 나눕니다.

- 헤더(`layout/site-header.tsx`, 로고만)·푸터(`layout/site-footer.tsx`)는 **루트 `layout.tsx`**가 모든 화면에 씌웁니다. 고객용 화면 모양이 하나뿐이고, 라우트 그룹에 두면 루트 `not-found.tsx`가 헤더·푸터를 받지 못하기 때문입니다. 모양이 다른 화면이 생기면 그때 라우트 그룹으로 나눕니다.
- 이동 메뉴·로그인·테마 전환은 두지 않습니다(PRD "메뉴 구조"). 로고도 `<Logo asLink={false} />`로 링크 없이 씁니다.
- 찾을 수 없음·오류·안내 화면은 견적서 언어를 알 수 없으므로 국문·영문을 함께 적습니다. 문의처 값은 아직 없어 `TODO`로 자리만 표시했습니다.
- `loading.tsx`는 두지 않습니다. 로딩 화면이 먼저 전송되면 없는 링크도 404가 아닌 200으로 응답합니다(`node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md`의 Status codes).

루트 `layout.tsx`가 SEO 메타데이터(`title.template = "%s | 사이트명"`)와 `Providers`(next-themes → Tooltip → sonner `Toaster`)를 감쌉니다. 테마는 `theme-provider.tsx`의 `forcedTheme="light"`와 `Toaster`의 `theme="light"`로 **라이트 고정**입니다(`globals.css`의 `.dark` 변수와 next-themes는 남겨 둠). 새 전역 프로바이더는 `src/components/providers/providers.tsx`에 추가합니다. 루트 레이아웃이 실패하면 `global-error.tsx`가 자체 `<html>`로 대신 렌더링됩니다(프로바이더·헤더·푸터 없음).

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

**새 페이지 추가 시**: `src/app/`(필요하면 라우트 그룹) 아래 `page.tsx` 생성 → `metadata.title` 지정. noindex는 루트 `layout.tsx`의 `metadata.robots`가 모든 화면에 적용하므로(PRD F008) 페이지마다 넣지 않고, `sitemap.ts`에도 추가하지 않습니다(공유 토큰이 들어가는 견적서 경로는 특히 넣지 않음).

### 데이터·검증

- `src/lib/validations/` — zod 스키마를 둘 곳(지금은 없음. PRD의 `quote.ts`부터 만듦).
- `TODO` 주석은 실제 값(문의처·로고)이나 서비스(오류 모니터링)를 연결할 위치입니다.
- 날짜만 필요한 값은 `"2026-12-07"` 형태 문자열로 두고 `lib/format.ts`의 `formatDate`로 표시합니다 (서버/브라우저 시간대 차이로 인한 hydration 불일치 방지).

## 라이브러리 선택 규칙 (중복 구현 금지)

훅·유틸을 직접 구현하지 말고 이미 설치된 라이브러리를 용도별로 **하나만** 씁니다.

| 상황 | 사용할 것 |
|---|---|
| 화면 크기·반응형 분기 | react-responsive `useMediaQuery` + `breakpoints` (모바일 여부는 `@/hooks/use-mobile`의 `useIsMobile`) |
| 새로고침 후 유지할 사용자 설정 | use-local-storage-state |
| 디바운스·클립보드·바깥 클릭·토글·타이머·이벤트 | usehooks-ts (`useDebounceValue`, `useCopyToClipboard`, `useOnClickOutside`, `useBoolean`, `useInterval` 등) |
| 클라이언트 전용 값 (hydration 안전) | usehooks-ts `useIsClient` |
| 다크모드 | next-themes `useTheme` |
| 폼 상태 / 토스트 / 날짜 | react-hook-form / sonner `toast` / date-fns (`ko` 로케일) |

usehooks-ts의 `useMediaQuery`·`useLocalStorage`는 위 전용 라이브러리와 겹치므로 사용하지 않습니다. `useIsMobile`은 shadcn `sidebar`가 이 이름으로 import하므로 이름을 바꾸지 않습니다.
