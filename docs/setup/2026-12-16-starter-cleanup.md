## 🧹 스타터킷 초기화 결과

### 요약

- PRD 정리 표(259~274줄) 기준으로 예제 라우트 그룹 3개와 관련 파일 32개를 지웠습니다. 헤더·푸터는 로고만 남긴 고객용 레이아웃으로 다듬어 루트 레이아웃으로 옮겼습니다. 사이트 이름·설명·로고, 라이트 테마 고정, 안내 페이지와 찾을 수 없음·오류 화면의 국문·영문 문구, `.env.example`, README·CLAUDE.md를 PRD에 맞췄습니다. 검증 명령은 모두 통과했습니다(`format:check`는 원래 있던 `.mcp.json` 1건만 실패).
- 작업 브랜치: `chore/starter-cleanup` / 기준 커밋: `b075f41`
- 삭제 32개 · 수정 18개 · 새로 씀 2개(`src/app/page.tsx`, 이 보고서) · 남김(확인 필요) 3개

### 분석 (PRD에서 뽑은 정보)

| 항목 | 내용 | PRD 줄 |
| --- | --- | --- |
| 프로젝트명 | "견적서 열람·PDF 다운로드" (제목에서 "MVP PRD" 제외) | 1 |
| 한 줄 소개 | 발행자가 Notion에 입력한 견적서를 클라이언트가 가입 없이 웹에서 확인하고 PDF로 내려받게 함 | 11 |
| 화면 | 견적서 보기, 견적서 PDF, 찾을 수 없음, 오류, 안내 페이지 (로그인·관리 화면 없음) | 136~171 |
| 메뉴 | 이동 메뉴 없음 | 134 |
| 전역 요구 | 라이트 테마 고정, 보조 화면은 국문·영문 병기, noindex | 266, 130, 170 |
| 정리 표 | 재사용(문구 수정), 수정(설정·`format.ts`·테마·`loading.tsx`), 신규, 배포 전 제거 4행 | 259~274 |
| 환경 변수 | `NOTION_API_KEY`, 데이터 소스 ID 3개, `NEXT_PUBLIC_SITE_URL`, 테스트용 `NOTION_API_BASE_URL` | 256 |

### 진행 상황

| Phase | 상태 | 메모 |
| --- | --- | --- |
| 0 사전 확인 | ✅ | 기존 브랜치 사용, 이전 보고서 없음, 기준 검증 기록 |
| 1 진단 | ✅ | 삭제 후보 32개, 수정 대상 18개 분류 |
| 2 실행 | ✅ | 한 번에 `git rm` → 연결 정리 → PRD 반영 → 문서화 |
| 3 검증 | ✅ | typecheck·lint·test·build 통과, format:check는 기존 실패만 남음 |
| 4 보고 | ✅ | 이 파일 |

### PRD 정리 표 처리 결과

| 정리 표 행 (PRD 줄) | 처리 |
| --- | --- |
| 재사용: `ui/`, `common/`, `error.tsx`, `not-found.tsx`, `global-error.tsx` (263) | 적용. 세 화면의 문구를 국문·영문 고객용으로 바꿈. `ui/`·`common/`은 그대로 |
| 수정: `site.ts`, `layout.tsx`, `sitemap.ts`, `robots.ts`, `next.config.ts` (264) | 사이트명 교체, `mainNav`·`footerNav`·`links` 제거, 사이트맵·robots에서 지운 주소 제거 적용. **`next.config.ts`의 견적서 응답 `X-Robots-Tag`·캐시 금지 헤더는 견적서 경로가 생길 때 하는 기능 작업이라 다음 단계로 넘김** |
| 수정: `lib/format.ts` (+테스트) (265) | 로직 확장이라 하지 않음 → 다음 단계 |
| 수정: `theme-provider.tsx`, `layout.tsx`의 `themeColor` (266) | 적용. 라이트 고정 (`providers.tsx`의 `Toaster`에도 `theme="light"`) |
| 수정: `app/loading.tsx` (267) | 적용. 삭제 |
| 신규: 라우트 그룹, `lib/notion/`, `validations/quote.ts`, 계산 모듈, PDF, 글꼴·로고 (268) | 기능 작업이라 하지 않음 → 다음 단계 |
| 배포 전 제거: `(auth)`, 로그인·회원가입 폼, `validations/auth.ts`(+테스트), `user-nav.tsx` (269) | 적용. 삭제 |
| 배포 전 제거: `(dashboard)`, `sections/dashboard/`, `lib/mock/dashboard.ts`, `nav.ts`, `layout/app-*`, `settings-form.tsx`, `validations/settings.ts` (270) | 적용. 삭제 |
| 배포 전 제거: `(marketing)` 홈·`/components`, `sections/marketing/`, `layout/site-*`·`main-nav`·`mobile-nav` (271) | 홈·`/components`·섹션·`main-nav`·`mobile-nav`는 삭제. 홈은 안내 페이지로 대체. **`site-header.tsx`·`site-footer.tsx`는 PRD가 삭제를 지목했지만 필수 레이아웃이라 다듬어 남김**(로고만, 링크 없음) |
| 배포 전 제거: `common/theme-toggle.tsx` (272) | 적용. 삭제 |

### 작업 기록

| 작업 | 현재 상황 | 이유 (근거) | 계획 | 실행 | 검증 |
| --- | --- | --- | --- | --- | --- |
| 예제 삭제 | 마케팅·대시보드·인증 예제 32개 파일 | PRD 267, 269~272 | 한 번에 `git rm` | `git rm -r` 1회 | typecheck 통과, 남은 참조 0건 |
| 필수 레이아웃 | 헤더·푸터가 `(marketing)` 그룹 안에 있음 | PRD 134(메뉴 없음), 170(링크 없음) | 루트 레이아웃으로 옮기고 로고만 남김 | `layout.tsx`, `site-header.tsx`, `site-footer.tsx`, `logo.tsx`(`asLink` 옵션 추가) | build HTML의 `/`·404에 `<header>`·`<footer>` 있음, `<a href>` 0개 |
| 사이트 정체성 | 이름 "Starter Kit", Rocket 아이콘 | PRD 1, 11, 264 | 이름·설명 교체, `FileText` 아이콘 | `site.ts`, `logo.tsx`, `package.json`·`package-lock.json`의 `name` | build `<title>` = "견적서 열람·PDF 다운로드" |
| 마케팅 홈 대체 | `/`가 스타터킷 소개 화면 | PRD 168, 170, 271 | 국문·영문 안내 정적 화면 | `src/app/page.tsx` 새로 씀 | build 라우트에 `/`, robots meta `noindex, nofollow, noarchive` |
| 보조 화면 문구 | 일반 404·오류 문구와 "홈으로" 버튼 | PRD 80~81, 170, 263 | PRD 문구 병기, 홈 링크 제거 | `not-found.tsx`, `error.tsx`, `global-error.tsx` | typecheck·build 통과 |
| 라이트 고정 | 기기 다크 모드를 따름 | PRD 266 | `forcedTheme`, `Toaster theme`, `themeColor` | 3곳 수정 (Context7로 next-themes 0.4.6 `forcedTheme` 확인) | build HTML `theme-color` = `#ffffff` |
| robots·sitemap | 지운 주소 포함 | PRD 71, 264 | 지운 주소 제거 | `robots.ts`, `sitemap.ts` | build 라우트에 `/robots.txt`, `/sitemap.xml` |
| 환경 변수 | Notion 변수 없음 | PRD 256 | 값 없이 설명과 추가 | `.env.example` | `NEXT_PUBLIC_` 없음 확인 |
| 문서 | README·CLAUDE.md가 스타터킷 설명 | 지침 4.8 | PRD 요약 + 개발 가이드 유지 | README 윗부분 새로 씀, CLAUDE.md `## 프로젝트` 추가·참조 수정 | 링크·경로·명령 존재 확인 |

### 삭제한 파일 (32개)

| 경로 | 등급 | 근거 |
| --- | --- | --- |
| `src/app/(auth)/` (`layout.tsx`, `login/page.tsx`, `signup/page.tsx`) | 🗑 예제·데모 | PRD 269 |
| `src/components/forms/login-form.tsx`, `signup-form.tsx` | 🗑 예제·데모 | PRD 269 |
| `src/lib/validations/auth.ts`, `auth.test.ts` | 🗑 예제·데모 | PRD 269 |
| `src/components/layout/user-nav.tsx` | 🗑 가짜 인증 UI | PRD 269 |
| `src/app/(dashboard)/` (`layout.tsx`, `dashboard/page.tsx`, `settings/page.tsx`) | 🗑 예제·데모 | PRD 270 |
| `src/components/sections/dashboard/` (3개) | 🗑 예제·데모 | PRD 270 |
| `src/lib/mock/dashboard.ts` | 🗑 예제·데모 | PRD 270 |
| `src/config/nav.ts` | 🧩 레이아웃 뼈대 | PRD 270, 로그인 화면 없음(14) |
| `src/components/layout/app-header.tsx`, `app-sidebar.tsx` | 🧩 레이아웃 뼈대 | PRD 270, 관리 화면 없음(51, 134) |
| `src/components/forms/settings-form.tsx`, `src/lib/validations/settings.ts` | 🗑 예제·데모 | PRD 270 |
| `src/app/(marketing)/page.tsx`, `components/page.tsx` | 🗑 예제·데모 | PRD 271 |
| `src/app/(marketing)/layout.tsx` | 🧩 레이아웃 뼈대 | 그룹의 페이지가 모두 지워짐. 헤더·푸터는 루트 `layout.tsx`로 옮김 |
| `src/components/sections/marketing/` (5개) | 🗑 예제·데모 | PRD 271 |
| `src/components/layout/main-nav.tsx`, `mobile-nav.tsx` | 🧩 레이아웃 뼈대 | PRD 134 "이동 메뉴 없음", 271 |
| `src/components/common/theme-toggle.tsx` | 🧱 기반 (PRD 지목) | PRD 272 |
| `src/app/loading.tsx` | 🧱 기반 (PRD 지목) | PRD 267 |

### 수정한 파일 (18개)

| 경로 | 변경 내용 | 근거 |
| --- | --- | --- |
| `src/config/site.ts` | 이름·설명 교체, `NavItem`·`mainNav`·`links`·`footerNav` 제거 | PRD 1, 11, 264 |
| `src/app/layout.tsx` | 헤더·`<main>`·푸터로 감쌈, `themeColor`를 `#ffffff` 하나로 | PRD 266, 지침 레이아웃 위치 |
| `src/components/layout/site-header.tsx` | 메뉴·GitHub·테마 토글·로그인 버튼 제거, 링크 없는 로고만 | PRD 134, 170, 272 |
| `src/components/layout/site-footer.tsx` | 메뉴 링크 제거, 링크 없는 로고 + 저작권 | PRD 134, 171 |
| `src/components/common/logo.tsx` | `Rocket` → `FileText`, `asLink` 옵션(기본 `true`) 추가, 사이드바 언급 주석 수정, 로고 TODO | PRD 170, 238 |
| `src/components/providers/theme-provider.tsx` | `forcedTheme="light"`, 주석 수정 | PRD 266 |
| `src/components/providers/providers.tsx` | `Toaster`에 `theme="light"` | PRD 266 (`ui/sonner.tsx`가 저장된 테마를 따름) |
| `src/app/not-found.tsx` | PRD 문구 국문·영문, "홈으로" 제거, 재요청 안내, `robots` noindex | PRD 80, 170 |
| `src/app/error.tsx` | PRD 문구 국문·영문, [다시 시도 / Try again], 문의 안내, "홈으로" 제거 | PRD 81, 170~171 |
| `src/app/global-error.tsx` | `error.tsx`와 같은 국문·영문 문구 | PRD 263 |
| `src/app/sitemap.ts` | `/components`·`/login`·`/signup` 제거 (`/`만) | PRD 264 |
| `src/app/robots.ts` | `/dashboard`·`/settings` disallow 제거, 막지 않는 이유 주석 | PRD 71, 264 |
| `package.json`, `package-lock.json` | `name`: `claude-nextjs-starterkit` → `invoice-web` (의존성 변경 없음) | 지침 4.4 |
| `.env.example` | Notion 변수 5개를 값 없이 추가 | PRD 256 |
| `README.md` | 윗부분 PRD 기반으로 새로 씀, 개발 가이드 참조 수정 | 지침 4.8 |
| `CLAUDE.md` | `## 프로젝트` 추가, 지운 파일 참조 수정 | 지침 4.8 |
| `.claude/agents/dev/code-reviewer.md` | 64줄의 `nav.ts`(`sidebarNav`·`routeLabels`)·`site.ts` 메뉴 언급 제거 | `nav.ts`·메뉴 필드 삭제 |

새로 씀: `src/app/page.tsx` (안내 페이지, PRD 168·170·271 "안내 페이지로 대체")

### 📝 문서 업데이트

- **README.md**: 새로 씀 — 제목·소개, 프로젝트 개요, 주요 화면(상태 포함), 핵심 기능(F001~F010), 기술 스택(`package.json` 버전 + 도입 예정 `@notionhq/client`·`@react-pdf/renderer`), 시작하기·환경 변수 표, 개발 상태, 문서 링크. 유지 — 명령어, Claude Code MCP·Slack 알림, 기본 보안 설정, 컴포넌트 계층, 훅 선택표, 자주 하는 작업, 참고 사항. 고친 부분 — 폴더 구조(실제 구조로), "포함된 페이지" 표 삭제(주요 화면으로 대체), 새 페이지 예제(`(dashboard)`·`nav.ts`·"Starter Kit" 제거), 테스트 예시(`auth.test.ts` → `utils.test.ts`), 버튼 링크 예제 주소(`/dashboard` → `/`), 폼·테이블 예제 경로(`git show b075f41:…`), 대시보드 레이아웃 설명 → `loading.tsx`를 두지 않는 이유, 라이트 고정 안내 추가.
- **CLAUDE.md**: `## 프로젝트` 절 추가(`@` import 없이 `docs/PRD.md` 안내). "라우트 그룹 = 레이아웃 3종" → "라우트와 레이아웃"(루트 헤더·푸터, 메뉴 없음, 국문·영문 병기, `loading.tsx` 없음, 라이트 고정). `nav.ts`·`lib/mock`·인증 TODO 설명 제거, "새 페이지 추가 시" 절차 수정, 예제 경로를 `git show b075f41:…`로 바꿈, 코드 리뷰 에이전트 경로 오타(`.claude/agents/code-reviewer.md` → `.claude/agents/dev/code-reviewer.md`) 수정. "### 스타터킷 정리 (프로젝트 시작 시)" 절은 위임 메시지대로 손대지 않음.
- **비워 둔 칸**: 문의처·실제 로고·공급자 정보 값은 PRD에 없음(238줄 "이 문서에 적지 않음") → 화면에는 일반 안내 문구와 TODO만 둠.

### 🧽 코드 정리

- 지운 `console.log`·`console.debug`·`console.info`: 없음(남은 코드에 원래 없었음). `console.error`는 오류 화면 2곳에 유지.
- 주석 처리된 코드 블록: 없음.
- 지운 화면을 설명하던 주석 수정: `logo.tsx`(사이드바 공용), `robots.ts`(대시보드 수집 제외), `site-header.tsx`(마케팅 헤더), `site-footer.tsx`, `theme-provider.tsx`.
- 남은 TODO:
  - `src/app/error.tsx:22` — 오류 모니터링 서비스(예: Sentry)로 전송
  - `src/app/error.tsx:43` — 발행자 문의처(연락처) 값이 정해지면 표시
  - `src/app/global-error.tsx:26` — 오류 모니터링 서비스(예: Sentry)로 전송
  - `src/app/not-found.tsx:28` — 발행자 문의처(연락처) 값이 정해지면 표시
  - `src/app/page.tsx:27` — 발행자 문의처(연락처) 값이 정해지면 표시
  - `src/components/common/logo.tsx:19` — 발행자의 실제 로고 파일이 정해지면 아이콘 교체

### 남긴 항목

| 항목 | 이유 |
| --- | --- |
| `src/components/layout/site-header.tsx`, `site-footer.tsx` | PRD 271은 삭제를 지목했지만 필수 레이아웃이라 다듬어 남김 |
| `src/components/ui/**` 27개 (`sidebar.tsx` 등) | 🛡 보호 |
| `common/icons.tsx`(GitHub 아이콘), `section.tsx`, `empty-state.tsx`, `copy-button.tsx`, `page-header.tsx` | 🧱 기반. 지금은 쓰는 곳이 없지만 PRD가 지목하지 않음 |
| `lib/utils.ts`의 `isActivePath`와 `utils.test.ts` | 🧱 기반. 메뉴가 없어 지금은 쓰지 않음 |
| `next-themes` 패키지, `globals.css`의 `.dark`·`sidebar` 변수 | 🧱 기반. PRD는 라이트 고정만 요구 |
| 이번 PRD에서 쓰지 않는 패키지: `react-hook-form`, `@hookform/resolvers`, `@tanstack/react-table`, `use-local-storage-state` (그리고 아직 쓰는 곳이 없는 `zod` — PRD 254에서 사용 예정) | 🛡 보호. 제거하지 않음 |
| `src/app/favicon.ico` | 🧱 기반. 스타터킷 기본 아이콘일 수 있음 → 확인 필요(로고가 정해지면 교체) |
| `src/config/site.ts`의 사이트 이름 | 확인 필요. PRD 제목에서 가져온 값으로, 실제 서비스명(브랜드)이 따로 있으면 바꿔야 함 |
| `sitemap.ts`의 `/` | 확인 필요. PRD 264는 "지운 페이지 주소 제거"만 요구해 남겼지만, 안내 페이지는 noindex(PRD 170)라 사이트맵에 두는 것과 맞지 않음. 빼려면 `publicRoutes`를 빈 배열로 하거나 `sitemap.ts`를 지움 |

### 검증

| 명령 | 정리 전 | 정리 후 |
| --- | --- | --- |
| typecheck | ✅ | ✅ |
| lint | ✅ (경고 0) | ✅ (경고 0) |
| format:check | ❌ `.mcp.json` 1건 (원래 있던 실패) | ❌ `.mcp.json` 1건 (같음, 정리 파일은 모두 통과) |
| test:run | ✅ (3개 파일, 16개) | ✅ (2개 파일, 9개 — `validations/auth.test.ts` 7개를 PRD 269에 따라 삭제) |
| build | - | ✅ (경고 0, 라우트: `/`, `/_not-found`, `/robots.txt`, `/sitemap.xml`) |

추가 확인: `git diff HEAD -- src/components/ui` 비어 있음, `package.json`은 `name`만 바뀜, `src/`·README·CLAUDE.md에 "Starter Kit" 0건, 지운 주소·파일 참조 0건(문서의 `git show b075f41:…` 예제 경로 제외, 두 경로 모두 `git cat-file`로 존재 확인).

### 확인할 주소 (메인 세션의 Playwright 확인용)

| 주소 | 기대 상태 | 확인 내용 |
| --- | --- | --- |
| `/` | 200 | 헤더(로고만, 링크 없음)·푸터, "견적서는 받으신 링크로 열람합니다" + 영문 문구, 링크 0개, 탭 제목 "견적서 열람·PDF 다운로드", `meta robots` = noindex |
| `/아무-주소` (예: `/no-such-page`) | 404 | 헤더·푸터 안에 "링크가 올바르지 않거나 더 이상 사용할 수 없습니다" + "This link is invalid or no longer available.", "홈으로" 버튼 없음 |
| `/dashboard`, `/settings`, `/login`, `/signup`, `/components` | 404 | 지운 화면 |
| `/robots.txt` | 200 | `Allow: /`만, disallow 없음 |
| `/sitemap.xml` | 200 | `/` 하나만 |
| 기기 다크 모드(`prefers-color-scheme: dark`)로 `/` | 200 | 라이트 테마로 보임 (PRD F008 수용 기준) |
| 오류 화면 | - | 지금은 오류를 낼 라우트가 없어 화면 확인 불가. 견적서 보기 구현 후 확인 |

### ⚠️ 주의사항

- **찾을 수 없음 화면의 robots meta가 두 개**: Next.js가 `noindex`를 자동으로 넣고, 페이지 `metadata`가 `noindex, nofollow, noarchive`를 하나 더 넣습니다. 영향: 동작에는 문제가 없음(지시가 합쳐짐). 권장: 중복이 싫으면 `not-found.tsx`의 `robots`를 지워도 됨(대신 `nofollow, noarchive`가 빠짐).
- **오류 화면에는 noindex가 없음**: `error.tsx`는 클라이언트 컴포넌트라 `metadata`를 쓸 수 없습니다. 영향: PRD F008("모든 응답에 noindex")이 아직 충족되지 않음. 권장: F008 구현 때 루트 `layout.tsx` metadata의 `robots`나 응답 헤더로 처리.
- **`og:url`이 `http://localhost:3000`**: 빌드 시 `NEXT_PUBLIC_SITE_URL`이 없어서입니다. 권장: 배포 전에 호스팅 환경 변수에 설정.
- **`global-error.tsx`에는 헤더·푸터가 없음**: 루트 레이아웃을 대신하는 최후 화면이라 구조상 피할 수 없습니다.
- **사이트 이름**: PRD 제목에서 가져온 "견적서 열람·PDF 다운로드"가 고객의 브라우저 탭·링크 미리보기에 그대로 보입니다. 실제 서비스명이 있으면 `src/config/site.ts`만 바꾸면 됩니다.

### 복원 방법

- 파일 하나: `git restore --source=b075f41 --staged --worktree -- <경로>`
- 이번 정리 전체(CLAUDE.md 제외):

  ```bash
  git restore --source=b075f41 --staged --worktree -- "src/app/(auth)" "src/app/(dashboard)" "src/app/(marketing)" src/app/loading.tsx src/app/error.tsx src/app/global-error.tsx src/app/layout.tsx src/app/not-found.tsx src/app/robots.ts src/app/sitemap.ts src/components/sections src/components/forms src/components/layout src/components/common/theme-toggle.tsx src/components/common/logo.tsx src/components/providers src/lib/validations src/lib/mock src/config/nav.ts src/config/site.ts package.json package-lock.json .env.example README.md .claude/agents/dev/code-reviewer.md
  ```

- `CLAUDE.md`는 이 명령에 넣지 마세요. 사용자가 커밋하지 않고 추가한 "### 스타터킷 정리 (프로젝트 시작 시)" 절까지 사라집니다. 되돌릴 때는 `git diff HEAD -- CLAUDE.md`를 보고 이번 변경 부분만 직접 되돌립니다.
- 새로 만든 파일은 직접 지웁니다: `src/app/page.tsx`, `docs/setup/2026-12-16-starter-cleanup.md`

### 다음 단계

- PRD 기능(이번에 하지 않음): `@notionhq/client`·`@react-pdf/renderer` 설치, 공개 열람용 라우트 그룹과 견적서 보기·PDF 라우트, `lib/notion/`, `lib/validations/quote.ts`, 계산 모듈, `lib/format.ts` 확장(영문 날짜, HKD·USD, 한국 시간 "오늘"), PDF 문서 컴포넌트·글꼴 (PRD 265, 268, 구현 순서 1~6)
- F008 노출 차단: 견적서·PDF 응답의 `X-Robots-Tag`·`Cache-Control: private, no-store`(`next.config.ts` 또는 라우트), 오류 화면 포함 모든 HTML의 noindex, 견적서 라우트의 `dynamic = "force-dynamic"`·`maxDuration` (PRD 70~71, 230, 264)
- 프로덕션 기반 점검: `NEXT_PUBLIC_SITE_URL`은 `.env.example`에 있고 설정 안내도 있음 ✅ / 보안 헤더·`poweredByHeader: false` 있음 ✅ / PRD 환경 변수 모두 `.env.example`에 있음 ✅ / 파비콘은 스타터킷 기본값일 수 있음 ⏳
- 사용자가 정할 값: 문의처(연락처), 실제 로고·파비콘, 공급자 정보(PRD 238), 실제 서비스명, 사이트맵에서 `/`를 뺄지

### 사용자가 할 일

1. `git status`와 `git diff HEAD --stat`으로 변경 확인
2. 메인 세션에서 `code-reviewer` 실행 (CLAUDE.md 규칙)
3. "확인할 주소" 표로 화면 확인
4. 이상이 없으면 `/git:commit`으로 커밋. 제안 메시지: `🔥 chore: 스타터킷을 PRD 기반 프로젝트로 초기화`

---

## 코드 리뷰 후 수정 (메인 세션)

`code-reviewer` 결과: Critical 0, Warning 2, Suggestion 3.

| 항목 | 처리 |
| --- | --- |
| W1 오류 화면에 noindex 없음 (PRD F008) | 수정. 루트 `layout.tsx`의 `metadata.robots`에 `noindex, nofollow, noarchive`를 한 번 두고, `page.tsx`·`not-found.tsx`의 중복 지정을 지움. `global-error.tsx`에는 `<meta name="robots">`를 직접 넣음 |
| W2 사이트맵에 noindex인 `/`가 있음 | 수정. `sitemap.ts`를 빈 목록으로 바꾸고 이유를 주석으로 적음. README·CLAUDE.md의 "새 페이지 추가" 안내도 맞춤 (위 "확인 필요"의 sitemap 항목 해결) |
| S1 다크 복구 안내가 문서와 다름 | 수정. `theme-provider.tsx` 주석에 되돌릴 세 곳을 적음 |
| S2 푸터 연도가 빌드 시점에 고정 | 남김. 배포할 때마다 갱신되고, 견적서 화면이 동적 렌더링이 되면 해소됨 |
| S3 사이트명이 임시 이름, `asLink` 기본값 미사용 | 남김. 사이트명은 "사용자가 정할 값". `asLink`는 다른 화면에서 홈 링크 로고를 쓸 수 있게 남긴 기반 옵션 |

수정 후 검증: typecheck·lint·test(9)·build 통과, format:check는 `.mcp.json` 1건(원래 있던 실패). `/`와 404 화면에 `noindex, nofollow, noarchive` 메타가 있고, `/sitemap.xml`은 빈 `<urlset>`입니다.
