# Next.js 모던 웹 스타터킷

어떤 웹 서비스든 **바로 기능 개발을 시작할 수 있도록** 레이아웃 · 다크모드 · 폼 검증 · 데이터 테이블 · SEO를 미리 갖춰 둔 스타터킷입니다.

## 기술 스택

| 분류 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, Turbopack) · React 19 · TypeScript |
| 스타일 · UI | Tailwind CSS 4 · shadcn/ui (`base-nova` 스타일, Base UI 기반) · lucide-react |

### 유틸리티 라이브러리 — "바퀴를 재발명하지 않는다"

| 용도 | 라이브러리 |
|---|---|
| 다크모드 | [next-themes](https://github.com/pacocoursey/next-themes) |
| 폼 상태 | [react-hook-form](https://react-hook-form.com) |
| 입력 검증 | [zod](https://zod.dev) + @hookform/resolvers |
| 토스트 알림 | [sonner](https://sonner.emilkowal.ski) (shadcn `sonner`) |
| 데이터 테이블 | [@tanstack/react-table](https://tanstack.com/table) v9 |
| 날짜 포맷 | [date-fns](https://date-fns.org) (`ko` 로케일) |
| 반응형 감지 | [react-responsive](https://github.com/yocontra/react-responsive) |
| 브라우저 저장 | [use-local-storage-state](https://github.com/astoilkov/use-local-storage-state) |
| 범용 훅 | [usehooks-ts](https://usehooks-ts.com) |

## 시작하기

Node.js `22.12` 이상(또는 `24` 이상)이 필요합니다.

```bash
npm install
cp .env.example .env.local   # 환경 변수 파일 만들기
npm run dev                  # http://localhost:3000
```

| 명령어 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 빌드 결과 실행 |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | 타입 검사 (페이지 주소 타입 생성 포함) |
| `npm run test` / `npm run test:run` | 단위 테스트 (변경 감시 / 1회 실행) |
| `npm run format` / `npm run format:check` | 코드 포맷 적용 / 검사 (Prettier + Tailwind 클래스 정렬) |

### 환경 변수

`.env.example`에 필요한 값과 설명이 있습니다. 배포 시에는 호스팅 서비스의 환경 변수 설정에 같은 값을 넣으세요.

| 변수 | 설명 |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | 배포 주소. 메타데이터(OG) · sitemap · robots의 기준이 됩니다. **비워 두면 `localhost:3000`으로 나가므로 배포 전 꼭 설정하세요.** |

### Claude Code MCP 서버

`.mcp.json`에 등록된 MCP 서버는 이 폴더에서 Claude Code를 처음 실행할 때 사용 승인을 묻습니다.

| 서버 | 용도 |
|---|---|
| `playwright` | 브라우저를 띄워 화면 동작 확인 |
| `context7` | 라이브러리 최신 문서 조회 (API 키 필요) |
| `sequential-thinking` | 복잡한 문제를 단계별로 나눠 생각 |
| `shadcn` | shadcn 컴포넌트 검색·추가 명령 안내 |

**Context7 API 키 설정**: `.mcp.json`에는 키 대신 `${CONTEXT7_API_KEY}`만 적혀 있고, 실행할 때 Claude Code가 이 자리를 채웁니다. Claude Code는 `.env`·`.env.local`을 읽지 않으므로, 키는 git에 올라가지 않는 Claude Code 개인 설정 파일 `.claude/settings.local.json`에 넣습니다.

1. [context7.com/dashboard](https://context7.com/dashboard)에서 API 키(`ctx7sk-`로 시작)를 발급합니다.
2. `.claude/settings.local.json`(없으면 새로 만듦)에 `env` 항목을 추가합니다. 파일에 다른 설정이 있으면 그대로 두고 `env`만 추가하세요.

   ```json
   {
     "env": {
       "CONTEXT7_API_KEY": "ctx7sk-..."
     }
   }
   ```

3. Claude Code를 다시 시작하고 `/mcp`에서 `context7`이 연결됐는지 확인합니다.

- `claude mcp list`에 `Missing environment variables: CONTEXT7_API_KEY` 경고가 나와도 위처럼 넣었다면 실제 조회는 정상입니다. 이 점검이 `settings.local.json` 값을 보지 않아서 생기는 경고입니다.
- 키가 틀리거나 비어 있어도 `/mcp`에는 연결됨으로 보이고, 문서를 조회할 때 `Invalid API key` 오류가 납니다.
- 키를 `.mcp.json`에 직접 적으면 git에 올라가 다른 사람이 볼 수 있으니 직접 적지 마세요.

### Claude Code Slack 알림 (선택)

Claude Code가 **권한을 요청하며 기다릴 때**와 **작업(응답)을 마쳤을 때** Slack으로 알림을 보냅니다. `.claude/settings.json`의 훅이 `.claude/hooks/slack-notify.mjs`를 실행하는 방식이며, 웹훅 URL을 설정하지 않으면 아무 동작도 하지 않습니다.

| 시점 | 훅 | 메시지 예 |
|---|---|---|
| 권한 창이 뜬 뒤 약 6초간 응답이 없을 때 | `Notification` (`permission_prompt`) | 🔐 [프로젝트] 권한 요청 — 터미널 명령 실행(Bash) 권한을 요청합니다. |
| Claude가 응답을 마쳤을 때 | `Stop` | ✅ [프로젝트] 작업 완료 — 마지막 답변(최대 3,000자) |

- 답변은 Slack의 `markdown` 블록으로 보내므로 굵게·제목·표·목록·코드 블록이 기호 없이 서식대로 보입니다. 알림창 미리보기에는 기호를 걷어낸 한 줄이 뜹니다.
- 권한 요청 문구(Claude Code는 영어로 넘겨줌)는 한국어로 바꿔 보냅니다. 처음 보는 문구는 원문을 함께 붙입니다.

**1. Slack 웹훅 만들기**: [api.slack.com/apps](https://api.slack.com/apps) → **Create New App** → From scratch → 왼쪽 **Incoming Webhooks** 켜기 → **Add New Webhook to Workspace** → 알림 받을 채널 선택 → 생성된 URL 복사

**2. `.env.local`에 값 넣기** — `.env.example`을 복사해 만든 `.env.local`(git에 올라가지 않음)에 채웁니다. `.env`에 넣어도 됩니다.

```bash
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T000/B000/XXXX
SLACK_MENTION_USER_ID=U0123ABCD
```

| 변수 | 설명 |
|---|---|
| `SLACK_WEBHOOK_URL` | (필수) 복사한 웹훅 URL. 비밀번호처럼 다루고 커밋·공유하지 마세요. |
| `SLACK_MENTION_USER_ID` | (선택) 본인 Slack 멤버 ID(`U`로 시작). 넣으면 메시지마다 본인을 @멘션해 데스크톱·모바일에 **알림창**이 뜹니다. Slack 프로필 → ⋮ → **멤버 ID 복사** |

값은 알림이 갈 때마다 새로 읽으므로 **Claude Code를 다시 시작할 필요가 없습니다**. `/hooks` 명령으로 등록된 훅을 확인할 수 있습니다.

값을 찾는 순서(위가 우선): OS 환경 변수 → 프로젝트 `.env.local` → 프로젝트 `.env` → `~/.claude/.env`

**모든 프로젝트에서 받으려면**: 이 스크립트를 `~/.claude/hooks/slack-notify.mjs`로 복사하고, `~/.claude/settings.json`에 같은 훅을 `"args": ["<홈 경로>/.claude/hooks/slack-notify.mjs", "--scope=user"]`로 등록한 뒤, 웹훅 URL은 `~/.claude/.env`에 넣습니다. `--scope=user`가 붙은 전역 훅은 이 스크립트가 따로 등록된 프로젝트에서는 건너뛰므로 알림이 두 번 오지 않습니다.

- 완료 알림에는 Claude의 마지막 답변 앞부분이 들어갑니다. 코드·경로가 포함될 수 있으니 **본인만 있는 채널**로 받으세요.
- 멘션을 쓰지 않는다면 Slack에서 해당 채널의 알림 설정을 **모든 새 메시지**로 바꿔야 알림창이 뜹니다.
- 휴대폰으로 바로 받으려면 Slack 환경설정 → 알림 → 모바일 알림을 **즉시** 보내도록 설정하세요.
- 메시지 모양만 확인(Git Bash·macOS·Linux): `echo '{"hook_event_name":"Stop","last_assistant_message":"test"}' | node .claude/hooks/slack-notify.mjs --dry-run`
- 끄려면 위 네 곳(OS 환경 변수, `.env.local`, `.env`, `~/.claude/.env`) **모두**에서 `SLACK_WEBHOOK_URL` 값을 지우세요. 빈 값은 "설정 안 함"으로 보고 다음 위치를 찾습니다.
- 보안을 위해 `https://hooks.slack.com/`으로 시작하는 주소에만 보냅니다.

### 기본 보안 설정

`next.config.ts`에서 모든 응답에 기본 보안 헤더(`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`)를 붙이고 `X-Powered-By` 헤더를 숨깁니다. 다른 사이트에 iframe으로 넣어야 하거나 카메라·위치 기능이 필요하면 해당 값을 수정하세요.

## 포함된 페이지

| 경로 | 레이아웃 | 내용 |
|---|---|---|
| `/` | 마케팅 | 랜딩 (히어로 · 기능 · 기술 스택 · FAQ · CTA) |
| `/components` | 마케팅 | UI 컴포넌트 쇼케이스 + 코드 복사 |
| `/dashboard` | 대시보드 | 지표 카드 + 주문 데이터 테이블 (정렬 · 검색 · 페이지 나누기) |
| `/settings` | 대시보드 | 설정 폼 (입력 · 선택 · 라디오 · 스위치 · 삭제 확인창) |
| `/login`, `/signup` | 인증 | 로그인 · 회원가입 폼 (zod 검증) |
| 그 외 | — | `loading` · `error` · `global-error` · `not-found`, `robots.txt`, `sitemap.xml` |

> 로그인·회원가입은 화면과 검증까지만 구현되어 있습니다. 코드의 `TODO` 위치에 실제 인증 서비스(Auth.js, Supabase Auth, Clerk 등)를 연결하세요.

## 폴더 구조

```
src/
├─ app/
│  ├─ layout.tsx               # 루트: 폰트 · SEO 메타데이터 · Providers
│  ├─ globals.css              # 테마 색상 변수 (:root = 라이트, .dark = 다크)
│  ├─ loading.tsx / error.tsx / global-error.tsx / not-found.tsx
│  ├─ robots.ts / sitemap.ts
│  ├─ (marketing)/             # 헤더 + 푸터 레이아웃
│  ├─ (dashboard)/             # 사이드바 + 상단 바 레이아웃
│  └─ (auth)/                  # 화면 중앙 카드 레이아웃
├─ components/
│  ├─ ui/                      # L1 shadcn 원본 컴포넌트
│  ├─ common/                  # L2 공통 블록
│  ├─ layout/                  # L3 레이아웃 뼈대
│  ├─ sections/                # L4 페이지 섹션 (marketing/, dashboard/)
│  ├─ forms/                   # L4 폼 (login, signup, settings)
│  └─ providers/               # 전역 프로바이더 (테마, 툴팁, 토스트)
├─ config/
│  ├─ site.ts                  # 사이트 이름 · 설명 · URL · 상단/푸터 메뉴
│  ├─ nav.ts                   # 사이드바 메뉴 · 브레드크럼 이름
│  └─ breakpoints.ts           # 반응형 기준값
├─ hooks/use-mobile.ts         # 모바일 여부 (react-responsive 기반)
└─ lib/
   ├─ utils.ts                 # cn() 클래스 병합 · isActivePath() 메뉴 활성 판정
   ├─ format.ts                # 날짜 · 통화 · 숫자 포맷 (format.test.ts = 테스트 예시)
   ├─ validations/             # zod 스키마
   └─ mock/                    # 예제 데이터 (실제 API로 교체)
```

> `(marketing)`처럼 괄호로 감싼 폴더는 **라우트 그룹**입니다. 주소(URL)에는 나타나지 않고 레이아웃만 나눕니다.

## 컴포넌트 계층 규칙

작은 부품을 조합해 큰 덩어리를 만듭니다. **위 계층만 아래 계층을 가져다 씁니다.**

```
L5 Page (app/)  →  L4 Section (sections/, forms/)  →  L3 Layout / L2 Common  →  L1 UI (ui/)
```

| 계층 | 폴더 | 규칙 |
|---|---|---|
| L1 UI | `components/ui/` | shadcn 원본. 직접 수정은 최소화하고 업무 로직을 넣지 않습니다. |
| L2 Common | `components/common/` | 여러 곳에서 재사용하는 블록 (Logo, ThemeToggle, PageHeader, EmptyState, CopyButton …) |
| L3 Layout | `components/layout/` | 헤더 · 푸터 · 사이드바 등 화면 뼈대 |
| L4 Section | `components/sections/`, `components/forms/` | 페이지를 구성하는 큰 영역 |
| L5 Page | `app/**/page.tsx` | 섹션을 조립만 합니다. 로직은 아래 계층으로 내립니다. |

## 훅 선택 기준표

같은 기능을 여러 라이브러리로 중복 구현하지 않도록, 상황별로 하나만 사용합니다.

| 상황 | 사용할 것 |
|---|---|
| 화면 크기 · 반응형 분기 | react-responsive `useMediaQuery` (+ `breakpoints`) |
| 새로고침 후에도 유지할 사용자 설정 | use-local-storage-state |
| 검색 입력 지연 (디바운스) | usehooks-ts `useDebounceValue` / `useDebounceCallback` |
| 클립보드 복사 | usehooks-ts `useCopyToClipboard` |
| 바깥 클릭 감지 | usehooks-ts `useOnClickOutside` (shadcn 컴포넌트가 이미 처리하면 사용 안 함) |
| 토글 · 타이머 · 이벤트 | usehooks-ts `useBoolean`, `useTimeout`, `useInterval`, `useEventListener` |
| 클라이언트에서만 다른 값 (hydration 안전) | usehooks-ts `useIsClient` |
| 다크모드 | next-themes `useTheme` |
| 폼 상태 | react-hook-form |

> usehooks-ts에도 `useMediaQuery` · `useLocalStorage`가 있지만, 이 두 용도는 위의 전용 라이브러리만 사용합니다.

**사용 예시**

```tsx
"use client"
import { useMediaQuery } from "react-responsive"
import useLocalStorageState from "use-local-storage-state"
import { breakpoints } from "@/config/breakpoints"

const isDesktop = useMediaQuery({ minWidth: breakpoints.lg })
const [pageSize, setPageSize] = useLocalStorageState("my-table:page-size", { defaultValue: 10 })
```

## 자주 하는 작업

### 새 페이지 추가

원하는 레이아웃 그룹 아래에 폴더와 `page.tsx`를 만듭니다.

```tsx
// src/app/(dashboard)/reports/page.tsx  →  주소: /reports
import type { Metadata } from "next"
import { PageHeader } from "@/components/common/page-header"

export const metadata: Metadata = { title: "리포트" }  // 탭 제목: "리포트 | Starter Kit"

export default function ReportsPage() {
  return <PageHeader title="리포트" description="월간 리포트를 확인합니다." />
}
```

그다음 메뉴에 노출하려면 `src/config/nav.ts`(사이드바) 또는 `src/config/site.ts`(상단 메뉴)에 항목을 추가합니다. 공개 페이지라면 `src/app/sitemap.ts`에도 경로를 추가하세요.

> **주소 오타는 타입 검사가 잡아 줍니다.** `typedRoutes`가 켜져 있어 `<Link href>`, `router.push()`, 메뉴 설정의 `href`에 없는 페이지 주소를 쓰면 `npm run typecheck`에서 오류가 납니다. 새 페이지를 만든 직후 타입 오류가 나면 `npm run dev`를 실행하거나 `npm run typecheck`를 다시 실행해 주소 목록을 갱신하세요.

### 테스트 추가

테스트 대상 파일 옆에 `*.test.ts` 파일을 만듭니다. 예시: `src/lib/format.test.ts`, `src/lib/validations/auth.test.ts`

```bash
npm run test                            # 저장할 때마다 자동 실행
npx vitest run src/lib/format.test.ts   # 파일 하나만 1회 실행
```

현재는 순수 함수·zod 스키마용(`node` 환경) 설정입니다. 컴포넌트 화면 테스트가 필요해지면 `vitest.config.mts`의 주석을 참고하세요.

### shadcn 컴포넌트 추가

```bash
npx shadcn@latest add calendar
```

`src/components/ui/`에 파일이 생성됩니다.

### 버튼 모양의 링크 만들기

Base UI는 **링크(`<a>`)를 Button으로 감싸지 말고, 링크에 버튼 스타일을 직접 입히도록** 권장합니다.

```tsx
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

<Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>대시보드</Link>
```

### 트리거에 버튼 연결하기 (`render` prop)

shadcn base 스타일은 예전의 `asChild` 대신 `render` prop을 사용합니다.

```tsx
<DialogTrigger render={<Button variant="outline" />}>열기</DialogTrigger>
```

### 검증 폼 만들기

1. `src/lib/validations/`에 zod 스키마를 정의합니다.
2. `useForm({ resolver: zodResolver(schema) })`로 폼을 만듭니다.
3. 각 입력을 `Controller` + `Field`로 감쌉니다. 예제: `src/components/forms/login-form.tsx`

```tsx
<Controller
  name="email"
  control={form.control}
  render={({ field, fieldState }) => (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor="email">이메일</FieldLabel>
      <Input {...field} id="email" aria-invalid={fieldState.invalid} />
      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
    </Field>
  )}
/>
```

### 토스트 알림

```tsx
import { toast } from "sonner"
toast.success("저장했습니다.")
```

### 테마 색상 변경

`src/app/globals.css`의 `:root`(라이트)와 `.dark`(다크) 변수를 수정합니다. 예: `--primary`.

## 참고 사항

- **Next.js 16 변경점:** `error.tsx`·`global-error.tsx`의 props는 `{ error, retry }`입니다. `LayoutProps<"/">`, `PageProps<"/x">`는 import 없이 쓰는 전역 타입입니다.
- **오류 화면 2단계:** 일반 페이지 오류는 `error.tsx`, 루트 레이아웃까지 실패하면 `global-error.tsx`가 표시됩니다. `global-error`는 루트 레이아웃과 테마 프로바이더를 대신하므로 항상 라이트 테마로 표시됩니다.
- **줄바꿈:** `.gitattributes`로 모든 텍스트 파일을 LF로 통일합니다. Windows에서도 `npm run format:check` 결과가 같습니다.
- **TanStack Table v9:** 사용할 기능을 `tableFeatures({...})`로 명시적으로 등록합니다. 예제: `src/components/sections/dashboard/data-table-columns.tsx`
- **날짜와 hydration:** 날짜만 필요한 값은 `"2026-12-07"` 형태 문자열로 두고 `lib/format.ts`의 `formatDate`로 표시하세요. 서버와 브라우저의 시간대가 달라도 같은 날짜가 나옵니다.
- **대시보드 레이아웃**은 사이드바 열림 상태를 쿠키에서 읽기 때문에 요청 시 렌더링(동적)됩니다.
