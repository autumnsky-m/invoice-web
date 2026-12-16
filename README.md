# 견적서 열람·PDF 다운로드

발행자가 Notion에 입력한 견적서를 클라이언트가 가입 없이 웹에서 확인하고 PDF로 내려받게 하는 MVP입니다.

> 요구사항의 원본은 [`docs/PRD.md`](./docs/PRD.md)입니다. 이 문서는 요약이며, 내용이 다르면 PRD를 따릅니다.

## 프로젝트 개요

- **목적**: 발행자가 Notion에 입력한 견적서를 클라이언트가 가입 없이 웹에서 확인하고 PDF로 내려받게 합니다.
- **사용자**: Notion으로 견적서를 작성하는 1인 발행자와, 링크로 견적서를 받는 외부 고객
- **범위**: 웹은 읽기 전용이며 입력·수정·발행은 Notion에서 합니다. 회원가입·로그인 없이 공유 링크로 접근합니다. (제외: 웹에서 견적서 작성·수정, 로그인·관리자 화면, 수락·서명, 알림 발송 등 — PRD "MVP 이후")

## 주요 화면

| 화면 | 역할 | 상태 |
|---|---|---|
| 견적서 보기 | 공유 링크로 들어와 견적서를 확인하고 안 탭 전환·PDF 다운로드 | ⏳ 구현 전 |
| 견적서 PDF | 현재 안 1개를 A4 PDF 파일로 내려줌 (화면 없는 파일 응답) | ⏳ 구현 전 |
| 찾을 수 없음 페이지 | 없는 링크·사용할 수 없는 링크를 국문·영문으로 안내 | ✅ 문구 반영 (문의처 미정) |
| 오류 페이지 | 견적서를 불러오지 못했을 때 국문·영문 안내와 [다시 시도] | ✅ 문구 반영 (문의처 미정) |
| 안내 페이지 | 사이트 주소만 입력한 사람에게 "받으신 링크로 열람" 안내 | ✅ 정적 화면 (문의처 미정) |

모든 화면은 이동 메뉴 없이 로고만 있는 헤더와 푸터를 씁니다. 주소(URL) 규칙과 접근 판정은 PRD를 따릅니다.

## 핵심 기능

| ID | 기능 | 설명 |
|---|---|---|
| F001 | 공유 링크 접근 판정 | 공유 토큰으로 견적서 1건만 열고, 통과하지 못하면 모두 "찾을 수 없음" |
| F002 | Notion 견적서·안·품목 조회 | 요청마다 Notion에서 읽어 앱 타입으로 변환·검증 |
| F003 | 견적서 웹 보기 | 상단 정보, 분류별 품목표, 합계·총계, 언어별 라벨, 모바일 대응 |
| F004 | 여러 안 탭 전환 | 링크 하나에서 1안·2안 등을 탭으로 전환 (안이 1개면 탭 숨김) |
| F005 | 금액 계산 | 웹·PDF가 같이 쓰는 순수 함수 하나로 계산 |
| F006 | PDF 다운로드 | 현재 안 1개를 서버에서 A4 PDF로 생성 |
| F007 | 유효기간 만료 표시 | 만료일이 지나면 내용은 그대로 두고 만료 표시 |
| F008 | 검색엔진·캐시 노출 차단 | 모든 응답에 noindex, 공유 캐시 저장 금지 |
| F009 | 오류·찾을 수 없음 안내 | 국문·영문을 함께 적어 안내 |
| F010 | 서비스 안내 | 주소만 입력한 사람에게 "받으신 링크로 접속" 안내 |

세부 규칙(접근 판정 순서, 금액 계산식, 언어별 라벨, Notion 데이터 모델, 수용 기준)은 PRD에 있습니다.

## 기술 스택

| 분류 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16.5.0 (App Router, Turbopack, `reactCompiler`, `typedRoutes`) · React 19.3.1 · TypeScript 5 |
| 스타일 · UI | Tailwind CSS 4.3.3 · shadcn/ui (`base-nova` 스타일, `@base-ui/react` 1.9) · lucide-react |
| 검증 · 날짜 | zod 4 · date-fns 4 (`ko` 로케일) |
| 테스트 | Vitest 5 (`node` 환경) |
| 테마 | next-themes (라이트 테마 고정) |
| 도입 예정 | `@notionhq/client` 5.35.0 (Notion 조회), `@react-pdf/renderer` 4.9.2 (PDF 생성) — 아직 설치하지 않음 |

스타터킷에서 넘어온 유틸리티 라이브러리(react-hook-form, @tanstack/react-table, sonner, react-responsive, use-local-storage-state, usehooks-ts)도 설치되어 있습니다. 용도별 선택 기준은 아래 [훅 선택 기준표](#훅-선택-기준표)를 보세요.

## 시작하기

Node.js `22.12` 이상(또는 `24` 이상)이 필요합니다(`package.json`의 `engines`).

```bash
npm install
cp .env.example .env.local   # 환경 변수 파일 만들기
npm run dev                  # http://localhost:3000
```

### 환경 변수

`.env.example`에 필요한 값과 설명이 있습니다. 배포 시에는 호스팅 서비스의 환경 변수 설정에 같은 값을 넣으세요.

| 변수 | 설명 |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | 배포 주소. 메타데이터(OG) · sitemap · robots의 기준이 됩니다. **비워 두면 `localhost:3000`으로 나가므로 배포 전 꼭 설정하세요.** |
| `NOTION_API_KEY` | Notion 연결(Integration) 토큰. 비밀값이며 서버에서만 씁니다. |
| `NOTION_QUOTES_DATA_SOURCE_ID` | 견적서 데이터 소스 ID |
| `NOTION_QUOTE_PLANS_DATA_SOURCE_ID` | 안 데이터 소스 ID |
| `NOTION_QUOTE_ITEMS_DATA_SOURCE_ID` | 품목 데이터 소스 ID |
| `NOTION_API_BASE_URL` | (선택, 테스트 전용) 가짜 Notion 서버 주소. **운영 환경에는 설정하지 않습니다.** |
| `SLACK_WEBHOOK_URL`, `SLACK_MENTION_USER_ID` | (선택) Claude Code Slack 알림용. 앱은 쓰지 않습니다. 아래 "Claude Code Slack 알림" 참고 |

Notion 값에는 `NEXT_PUBLIC_`을 붙이지 않습니다. Notion 관련 변수는 PRD 구현 순서 4번(Notion 조회)부터 사용합니다.

## 개발 상태

- ✅ 스타터킷 정리: 예제 화면(마케팅·대시보드·가짜 로그인)과 예제 데이터 제거, 로고만 있는 헤더·푸터, 라이트 테마 고정, `loading.tsx` 제거
- ✅ 정적 화면: 안내 페이지, 찾을 수 없음·오류 화면의 국문·영문 문구
- ⏳ PRD 구현 순서 1~2: PDF 기술 검증, Notion 사전 검증
- ⏳ 구현 순서 3~4: 계산 모듈(F005), Notion 조회·검증·접근 판정(F001, F002, F009)
- ⏳ 구현 순서 5~6: 견적서 보기(F003, F004, F007), PDF 문서(F006)
- ⏳ 구현 순서 7: 노출 차단 헤더·메타(F008), 실제 Notion 연결, 배포
- ⏳ 사용자가 정할 값: 문의처, 실제 로고, 공급자 정보

작업 단위(Task)와 진행 상태, 결정이 필요한 항목은 [개발 로드맵](./docs/ROADMAP.md)에서 관리합니다.

## 문서

- [PRD](./docs/PRD.md) — 요구사항 원본
- [개발 로드맵](./docs/ROADMAP.md) — Phase·Task별 개발 순서, 진행 상태, 결정 필요 항목
- [개발 지침](./CLAUDE.md) — Claude Code와 개발자가 따르는 규칙
- Notion 연동 분석: [데이터베이스 활용 분석](./docs/notion/2026-12-11-database-analysis.md) · [적용 초안](./docs/notion/2026-12-11-integration-draft.md) · [PRD 검토](./docs/notion/2026-12-11-prd-review.md)

---

# 개발 가이드

## 명령어

| 명령어 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 빌드 결과 실행 |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | 타입 검사 (페이지 주소 타입 생성 포함) |
| `npm run test` / `npm run test:run` | 단위 테스트 (변경 감시 / 1회 실행) |
| `npm run format` / `npm run format:check` | 코드 포맷 적용 / 검사 (Prettier + Tailwind 클래스 정렬) |

## Claude Code MCP 서버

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

## Claude Code Slack 알림 (선택)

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

## 기본 보안 설정

`next.config.ts`에서 모든 응답에 기본 보안 헤더(`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`)를 붙이고 `X-Powered-By` 헤더를 숨깁니다. 다른 사이트에 iframe으로 넣어야 하거나 카메라·위치 기능이 필요하면 해당 값을 수정하세요.

## 폴더 구조

```
src/
├─ app/
│  ├─ layout.tsx               # 루트: 폰트 · SEO 메타데이터 · Providers · 헤더/푸터
│  ├─ page.tsx                 # 안내 페이지 (주소만 입력했을 때)
│  ├─ globals.css              # 테마 색상 변수 (:root = 라이트, .dark = 다크. 지금은 라이트 고정)
│  ├─ error.tsx / global-error.tsx / not-found.tsx   # 오류 · 찾을 수 없음 화면 (국문·영문)
│  └─ robots.ts / sitemap.ts
├─ components/
│  ├─ ui/                      # L1 shadcn 원본 컴포넌트
│  ├─ common/                  # L2 공통 블록
│  ├─ layout/                  # L3 레이아웃 뼈대 (site-header: 로고만, site-footer)
│  └─ providers/               # 전역 프로바이더 (테마, 툴팁, 토스트)
├─ config/
│  ├─ site.ts                  # 사이트 이름 · 설명 · URL
│  └─ breakpoints.ts           # 반응형 기준값
├─ hooks/use-mobile.ts         # 모바일 여부 (react-responsive 기반)
└─ lib/
   ├─ utils.ts                 # cn() 클래스 병합 · isActivePath() 메뉴 활성 판정
   └─ format.ts                # 날짜 · 통화 · 숫자 포맷 (format.test.ts = 테스트 예시)
```

PRD 구현 때 공개 열람용 라우트 그룹, `lib/notion/`, `lib/validations/quote.ts`, 계산 모듈, PDF 문서 컴포넌트를 추가합니다(PRD "스타터킷 재사용·정리"의 신규 항목). 괄호로 감싼 폴더는 **라우트 그룹**으로, 주소(URL)에는 나타나지 않고 레이아웃만 나눕니다.

## 컴포넌트 계층 규칙

작은 부품을 조합해 큰 덩어리를 만듭니다. **위 계층만 아래 계층을 가져다 씁니다.**

```
L5 Page (app/)  →  L4 Section (sections/, forms/)  →  L3 Layout / L2 Common  →  L1 UI (ui/)
```

| 계층 | 폴더 | 규칙 |
|---|---|---|
| L1 UI | `components/ui/` | shadcn 원본. 직접 수정은 최소화하고 업무 로직을 넣지 않습니다. |
| L2 Common | `components/common/` | 여러 곳에서 재사용하는 블록 (Logo, PageHeader, EmptyState, CopyButton …) |
| L3 Layout | `components/layout/` | 헤더 · 푸터 등 화면 뼈대 |
| L4 Section | `components/sections/`, `components/forms/` | 페이지를 구성하는 큰 영역 (지금은 없음. 필요할 때 폴더를 만듦) |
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

`src/app/`(필요하면 라우트 그룹) 아래에 폴더와 `page.tsx`를 만듭니다. 헤더·푸터는 루트 `layout.tsx`가 씌우므로 페이지에서 다시 넣지 않습니다.

```tsx
// src/app/example/page.tsx  →  주소: /example
import type { Metadata } from "next"
import { PageHeader } from "@/components/common/page-header"

export const metadata: Metadata = { title: "예시" }  // 탭 제목: "예시 | 견적서 열람·PDF 다운로드"

export default function ExamplePage() {
  return <PageHeader title="예시" description="페이지 설명" />
}
```

검색엔진 차단(noindex)은 루트 `layout.tsx`의 `metadata.robots`가 모든 화면에 적용하므로 페이지마다 넣지 않습니다(PRD F008). 같은 이유로 `src/app/sitemap.ts`는 비어 있으며, 공유 토큰이 들어가는 견적서 경로는 특히 넣지 않습니다(PRD 접근 규칙). 고객용 화면에는 이동 메뉴를 두지 않습니다.

> **주소 오타는 타입 검사가 잡아 줍니다.** `typedRoutes`가 켜져 있어 `<Link href>`, `router.push()`에 없는 페이지 주소를 쓰면 `npm run typecheck`에서 오류가 납니다. 새 페이지를 만든 직후 타입 오류가 나면 `npm run dev`를 실행하거나 `npm run typecheck`를 다시 실행해 주소 목록을 갱신하세요.

### 테스트 추가

테스트 대상 파일 옆에 `*.test.ts` 파일을 만듭니다. 예시: `src/lib/format.test.ts`, `src/lib/utils.test.ts`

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

<Link href="/" className={buttonVariants({ variant: "outline" })}>안내</Link>
```

### 트리거에 버튼 연결하기 (`render` prop)

shadcn base 스타일은 예전의 `asChild` 대신 `render` prop을 사용합니다.

```tsx
<DialogTrigger render={<Button variant="outline" />}>열기</DialogTrigger>
```

### 검증 폼 만들기

1. `src/lib/validations/`에 zod 스키마를 정의합니다.
2. `useForm({ resolver: zodResolver(schema) })`로 폼을 만듭니다.
3. 각 입력을 `Controller` + `Field`로 감쌉니다. 예제: `git show b075f41:src/components/forms/login-form.tsx` (스타터킷 원본)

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

지금은 PRD에 따라 **라이트 테마로 고정**되어 있어 `:root` 값만 화면에 쓰입니다(`theme-provider.tsx`의 `forcedTheme="light"`, `providers.tsx`의 `Toaster theme="light"`, `layout.tsx`의 `themeColor`). 다크모드를 다시 켜려면 이 세 곳을 되돌립니다.

## 참고 사항

- **Next.js 16 변경점:** `error.tsx`·`global-error.tsx`의 props는 `{ error, retry }`입니다. `LayoutProps<"/">`, `PageProps<"/x">`는 import 없이 쓰는 전역 타입입니다.
- **오류 화면 2단계:** 일반 페이지 오류는 `error.tsx`, 루트 레이아웃까지 실패하면 `global-error.tsx`가 표시됩니다. `global-error`는 루트 레이아웃과 테마 프로바이더를 대신하므로 항상 라이트 테마로 표시됩니다.
- **줄바꿈:** `.gitattributes`로 모든 텍스트 파일을 LF로 통일합니다. Windows에서도 `npm run format:check` 결과가 같습니다.
- **TanStack Table v9:** 사용할 기능을 `tableFeatures({...})`로 명시적으로 등록합니다. 예제: `git show b075f41:src/components/sections/dashboard/data-table-columns.tsx` (스타터킷 원본)
- **날짜와 hydration:** 날짜만 필요한 값은 `"2026-12-07"` 형태 문자열로 두고 `lib/format.ts`의 `formatDate`로 표시하세요. 서버와 브라우저의 시간대가 달라도 같은 날짜가 나옵니다.
- **`loading.tsx`를 두지 않는 이유:** 로딩 화면이 먼저 전송되면 없는 링크도 404가 아닌 200으로 응답합니다(`node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md`의 Status codes). 견적서 경로에는 로딩 화면을 적용하지 않습니다.
