# Development Guidelines

> AI Agent 전용 작업 규칙. 요구사항 원문은 `docs/PRD.md`, 작업 순서는 `docs/ROADMAP.md`, 버전·명령어 원문은 `CLAUDE.md`·`AGENTS.md`.
> 이 문서와 PRD가 다르면 **PRD를 따르고** 이 문서를 고친다.
> 2026-12-22에 새 방향(웹에서 작성, Supabase 저장)으로 다시 썼다.

## 1. 프로젝트 요약

- 운영자가 로그인해 웹에서 견적서를 작성·수정·관리하고, 발행하면 생기는 **공유 토큰 링크**로 고객이 로그인 없이 열람하고 PDF로 내려받는다.
- 저장과 로그인은 Supabase.
- 순서: 화면(UI/UX) → 기능(시험용 저장소) → Supabase 연동 → 배포 → AI. **Supabase와 AI를 앞당겨 만들지 않는다.** 디자인이 확정되기 전에 기능을 붙이지 않는다.
- 회원별 견적 권한 세분화·영문·외화를 **만들지 않는다**(PRD "MVP 이후").
- 스택: Next.js 16.5.0 (App Router, `reactCompiler`, `typedRoutes`) / React 19.3.1 / Tailwind CSS 4.3.3 / shadcn `base-nova`(Base UI) / zod 4 / date-fns 4 / Vitest 5.
- PDF 생성에 `@react-pdf/renderer` **4.9.2**와 `assets/fonts/pretendard/`의 정적 글꼴을 사용한다.
- 설치 예정(Task 022-1): `@supabase/supabase-js`, `@supabase/ssr`.

## 2. 디렉터리 구조와 배치 규칙

| 위치 | 용도 | 규칙 |
| --- | --- | --- |
| `src/app/` | 라우트 | `page.tsx`는 섹션 조립만. 로직은 `src/lib/`·`sections/`로 내린다 |
| `src/app/not-found.tsx`·`error.tsx`·`global-error.tsx`·`(public)/page.tsx` | 찾을 수 없음·오류·최후 오류·안내 화면 | 사유·원본 오류 문구를 표시하지 않는다 |
| `src/proxy.ts` (신규) | 로그인 확인과 이동 | Next.js 16은 `middleware.ts`가 아니다 |
| `src/components/ui/` | shadcn 원본 | 업무 로직 금지. 수정 최소화. 추가는 `npx shadcn@latest add <name>` |
| `src/components/common/` | L2 공용 조각 | 로고 모양은 `logo.tsx`의 `LogoMark`에서만 바꾼다 |
| `src/components/layout/` | L3 헤더·푸터·사이드바 | 이동 메뉴는 로그인한 운영자 화면에만 둔다 |
| `src/components/sections/`·`forms/` (신규) | L4 작성 화면·목록·고객 견적서·폼 | 화면 덩어리는 여기에 둔다 |
| `src/components/providers/` | 전역 프로바이더 | 새 전역 프로바이더는 `providers.tsx`에만 추가 |
| `src/config/site.ts` | 사이트명·설명·URL | 공급자 정보를 여기에 두지 않는다(Supabase에 저장) |
| `src/lib/quote-store/` (신규) | 견적·공급자 정보 저장의 유일한 입구 | 아래 4.2절. 화면은 이 폴더의 함수만 부른다 |
| `src/lib/supabase/` (연동 단계에서 신규) | Supabase 클라이언트 | `quote-store/`와 로그인 코드에서만 쓴다 |
| `.data/` (신규) | 시험용 저장소의 파일 | git에서 제외한다. 실제 견적이 들어갈 수 있으므로 내용을 옮기거나 출력하지 않는다 |
| `src/lib/quote/` | 국문 라벨·화면 타입, 추후 금액 계산·문서번호·만료 판정 | 업무 규칙은 순수 함수로 작성하고 테스트한다 |
| `src/lib/mock/` | 인증 연동 전 계정·회원 예시 | 화면 코드에서는 서버 페이지에서만 읽는다 |
| `src/lib/validations/quote.ts` | 앱 타입(zod 스키마 + `z.infer`) | 데이터베이스 타입과 분리 |
| `src/lib/format.ts` | 날짜·금액 표시 | 표시 포맷은 여기에만 추가. 테스트는 `format.test.ts` |
| `supabase/migrations/` (신규) | 테이블·RLS·함수 SQL | 대시보드에서만 바꾸지 않고 항상 SQL 파일로 남긴다 |
| `docs/private/` | 실제 견적 엑셀 (gitignore) | 내용과 **파일명**을 코드·테스트·문서·작업 파일·커밋에 **절대 옮기지 않는다** |
| `docs/plans/` | Claude Code plan 파일 저장 위치(`.claude/settings.json`) | 직접 편집하지 않는다 |
| `tasks/` | ROADMAP 작업 파일 `XXX-description.md` | 아래 8절 |

- 계층 방향: `L5 page → L4 sections/·forms/ → L3 layout/ · L2 common/ → L1 ui/`. 아래 계층이 위 계층을 import하면 안 된다.

## 3. 코드 스타일

- Prettier: 세미콜론 없음, 큰따옴표, `trailingComma: es5`. 클래스 정렬은 `prettier-plugin-tailwindcss`에 맡긴다(`cn()`·`cva()` 포함).
- `*.md`는 Prettier 대상이 아니다. 마크다운 표를 자동 포맷하지 않는다.
- 주석·화면 문구·테스트 이름은 **한국어**로 쓴다. 견적서 라벨은 라벨 모듈 한 곳을 거친다.
- 줄바꿈은 LF(`.gitattributes`).
- `TODO` 주석은 "실제 값·서비스를 연결할 자리"에만 쓴다. 가짜 데이터로 먼저 만든 화면은 실제 저장을 연결할 때 가짜 데이터를 **반드시 제거**한다.

## 4. 기능 구현 규칙

### 4.1 로그인·권한 (F001, Supabase 연동 단계)

- MVP의 가입·로그인은 **Google만** 지원하고 메일은 보내지 않는다. 이메일 가입·비밀번호 화면은 지우지 않고 숨긴다(PRD "MVP 이후").
- 연동 전에는 가입·로그인과 관리자 화면을 예시로만 확인한다. 가짜 로그인 처리를 만들지 않는다. 그동안은 내 컴퓨터에서만 실행하고 배포하지 않는다.

- `src/proxy.ts`의 확인만 믿지 않는다. 데이터를 읽고 쓰는 서버 코드에서도 로그인을 다시 확인한다.
- RLS로 승인된 회원만 업무 데이터에 접근하게 한다. 미승인 계정은 본인의 신청 상태만 볼 수 있고, 회원 관리는 2단계 인증을 마친 대표 관리자만 할 수 있다. 일반 관리자는 내 계정에서 본인 이관 요청에만 응답한다.
- Supabase는 `invoice-web` 프로젝트만 쓴다. 같은 조직의 다른 프로젝트는 조회·변경하지 않으며, MCP를 호출할 때마다 대상 프로젝트를 확인한다.
- 사용자의 비밀번호와 비밀 키를 대화로 받지 않는다. 사용자가 직접 입력하게 안내한다.

### 4.2 저장 (F002, F003, F007)

- 저장·조회는 `src/lib/quote-store/`의 함수로만 한다. 화면에서 파일이나 테이블에 직접 접근하지 않는다.
- **연동 전(시험용 저장소)**: 서버 코드가 `.data/`에 파일로 저장한다. 데이터 모양은 PRD "데이터 모델"을 따른다. 운영 환경에서는 오류를 내고 멈추게 한다. `.gitignore`에 `/.data/`를 먼저 추가한 뒤 파일을 만든다.
- **연동 단계**: `quote-store/` 안만 Supabase로 바꾸고 함수의 이름과 결과 모양은 유지한다. 바꾼 뒤 시험용 코드와 `.data/`를 지운다(지우기 전 사용자에게 확인).
- 견적·안·품목은 데이터베이스 함수 하나로 **한 번에 저장**한다. 여러 요청으로 나눠 저장하지 않는다.
- **저장 필수 칸**(목록은 PRD "저장")이 비면 저장하지 않고 빠진 칸 이름을 모두 적은 팝업을 띄운다. 입력 내용은 유지한다. 화면과 서버가 `quote.ts`의 같은 규칙으로 검사한다. 0을 빈칸으로 처리하지 않는다. 팝업은 `ui/alert-dialog.tsx`를 쓰고 발행 검사도 같은 팝업을 쓴다.
- **[새 견적]**은 누르는 즉시 견적 1건을 저장한다(필수 칸 검사 없음). 사이드바 "새 견적"도 같다. `<Link>`나 GET 요청으로 만들지 않는다(prefetch로 빈 견적이 생김). 처리 중에는 다시 누를 수 없게 한다.
- `SUPABASE_SECRET_KEY`는 RLS를 건너뛴다. 고객 링크 조회용 서버 코드에서만 쓰고, 그 파일 첫 줄에 `import "server-only"`를 둔다.
- `server-only`를 쓰기 시작하면 `vitest.config.mts`에 빈 모듈 별칭을 추가한다(Vitest에서 import가 실패함).
- 브라우저 임시저장은 견적별로 키를 나누고, 저장 성공과 로그아웃 때 지운다.

### 4.3 금액 계산 (F005)

- **순수 함수 하나**를 작성 화면·목록·고객 화면·PDF·Excel이 같이 호출한다. 총계를 데이터베이스에 저장하지 않는다.
- 소수(수량·일수·비율)는 10의 거듭제곱을 곱한 정수로 계산하고 **마지막에만 내림**. 중간 반올림 금지.
  - 해야 함: `100 × 0.29 × 171` → `4959`
  - 하면 안 됨: 부동소수 그대로 `Math.floor` → `4958`
- 자동 계산에서 수량이나 일수가 비면 단가만 표시하고 합계에서 뺀다. 0과 빈칸을 구별한다.
- 합계 제외가 우선이다. 그 외에는 내역별 직접 입력 금액(0원 이상 정수)을 우선하고 값이 없으면 자동 계산한다. 음수 단가·음수 할인 행은 허용하지 않는다.
- 규칙 원문은 PRD "금액 계산 규칙". 직접 규칙을 추가·완화하지 않는다.
- Excel 내보내기만 예외로 셀에 수식을 넣는다. 순서와 내림 위치를 계산 함수와 같게 하고, 계산 함수의 결과를 수식의 결과 값으로 함께 저장한다. 내림 직전의 반올림은 부동소수 오차 보정에만 쓴다.

### 4.4 발행 (F008)

- 문서번호와 토큰은 처음 발행할 때 서버에서 한 번만 만든다. 재발행하면 같은 값을 쓴다.
- 문서번호의 날짜는 [발행]을 처음 누른 날(한국 시간)이다. 작성일이나 [새 견적]을 누른 날이 아니다.
- 번호 중복은 데이터베이스가 막는다. 화면에서 "마지막 번호 + 1"을 계산하지 않는다.
- 순번은 `document_number_counters`(PRD "문서번호 순번")에서 발행 함수로만 올린다. 남아 있는 견적의 번호를 세어 구하지 않는다(삭제한 번호가 다시 나옴). 견적을 삭제해도 순번을 줄이지 않는다. 시험용 저장소도 `.data/`에 같은 값을 둔다.
- 발행할 때 공급자 정보를 견적에 함께 보관한다(`supplierSnapshot`). 발행 중인 견적의 작성 화면·고객 화면·PDF·Excel은 보관한 값을, 작성 중인 견적은 현재 값을 쓴다. 재발행하면 새로 보관한다.
- 발행 중인 견적의 본문 수정은 화면과 데이터베이스 함수에서 거절한다. 운영자용 별칭은 별도로 변경할 수 있고 고객 화면·PDF·Excel에는 포함하지 않는다.

### 4.5 고객 링크 판정 (F009)

- 판정 순서는 PRD "공유 링크" 표를 **그 순서 그대로** 구현한다. 결과 타입은 `ok | notFound | error`.
- 토큰 형식: 정규식 `^[0-9a-f]{48}$`. 불일치면 **데이터베이스를 조회하지 않고** `notFound`.
- 틀린 링크·작성 중·발행 취소는 **같은** 404 화면이어야 한다. 사유를 구별하는 분기·문구를 만들지 않는다.
- 서버 로그에는 토큰 **앞 4자만** 남긴다.
- 화면에 필요한 값만 브라우저로 넘긴다. 작성자·내부 ID를 넘기지 않는다.

### 4.6 고객 화면·PDF·Excel (F010~F013)

- 고객 견적서의 안 탭은 shadcn `Tabs`. 안 1개면 탭을 렌더링하지 않는다. 탭 전환 시 상단 견적액도 바뀐다.
- [PDF 다운로드]는 `<a href>`. `next/link`의 `<Link>` 금지(prefetch), `download` 속성 금지.
- 고객 화면은 360px에서 카드형·가로 스크롤 없음, 1280px에서 표.
- 날짜는 `"YYYY-MM-DD"` 문자열로 다루고 `lib/format.ts`로 표시. 만료 판정은 한국 시간 기준, 만료일 당일까지 유효.
- PDF는 Node.js 런타임 Route Handler. Edge 런타임 금지.
- PDF 글꼴은 정적 TTF/WOFF 굵기별 파일, `path.join(process.cwd(), …)`로 읽는다. 가변 글꼴 금지.
- PDF 한글 줄바꿈: `Font.registerHyphenationCallback`에서 한글 단어를 글자 단위로 나누고 `{ string, hyphen: null }`을 반환.
- PDF의 안 지정은 **탭 순서 번호(1부터)**. 번호 없음 → 1번 안, 잘못된 번호 → 404.
- 파일명 규칙과 `filename*=UTF-8''` 인코딩은 PRD "PDF 생성 방식"을 따른다.

### 4.7 노출 차단 (F014)

- noindex는 루트 `layout.tsx`의 `metadata.robots`가 담당한다. 페이지마다 중복 지정하지 않는다. `global-error.tsx`만 직접 `<meta>`를 둔다.
- `robots.ts`에서 고객 링크 경로를 막지 않는다. `sitemap.ts`에 고객 링크 경로를 넣지 않는다.
- 고객 화면·PDF는 `export const dynamic = "force-dynamic"`과 `Cache-Control: private, no-store`. 요청 안의 중복 조회만 React `cache()`.
- `metadata.title`·Open Graph에 고객명·건명을 넣지 않는다. 사이트명만.
- 고객 화면에서 외부 도메인 리소스(CDN 이미지·폰트·스크립트) 금지.
- 고객 링크 경로에 `loading.tsx`를 만들지 않는다(404가 200으로 바뀜).

## 5. 라이브러리 사용 규칙

- Next.js API를 쓰기 전에 `node_modules/next/dist/docs/`의 해당 가이드를 읽는다. 라이브러리 API는 Context7로 확인한다.
- 버전 특이사항:
  - `error.tsx` props는 `{ error, retry }`. `reset` 금지.
  - `PageProps<"/x">`·`LayoutProps<"/">`는 전역 타입. import·재정의 금지.
  - `reactCompiler: true` → `useMemo`·`useCallback`·`React.memo` 추가 금지.
  - `typedRoutes: true` → 주소 타입은 `import type { Route } from "next"`. `as Route`는 동적 조합 문자열에만. 새 라우트 후 타입 오류면 `npm run typecheck` 재실행.
  - shadcn base-nova: `asChild` 금지, `render` prop 사용. 링크 버튼은 `<Link className={buttonVariants(...)}>`.
  - Tailwind 4: `tailwind.config`·PostCSS 설정 생성 금지. 테마 변수는 `src/app/globals.css`.
- 스타터킷 원본에서 다시 쓸 코드는 `git show b075f41:<경로>`로 본다(`login-form.tsx`, `app-sidebar.tsx`, `data-table.tsx`).
- 용도별 하나만:

| 용도 | 사용 | 금지 |
| --- | --- | --- |
| 반응형 | react-responsive `useMediaQuery` + `breakpoints`, 모바일은 `useIsMobile` | usehooks-ts `useMediaQuery` |
| 브라우저 임시저장 | use-local-storage-state | usehooks-ts `useLocalStorage` |
| 디바운스·클립보드·타이머 등 | usehooks-ts | 직접 구현 |
| 폼 | react-hook-form + zod 4 | 다른 폼·검증 라이브러리 |
| 날짜 | date-fns (`ko`) via `lib/format.ts` | `toLocaleDateString` 직접 호출 |
| 클래스 병합 | `@/lib/utils`의 `cn` | clsx·twMerge 추가 |

- 테마는 **라이트 고정**. 다크 모드 전환 UI를 만들지 않는다. `layout.tsx`의 `light` 클래스와 `viewport.themeColor`, `globals.css`의 `color-scheme`, `providers.tsx`의 `Toaster theme`을 일치시킨다.
- `unstable_cache` 금지(발행 취소한 견적이 노출될 수 있음).
- 새 패키지는 PRD "기술 스택"에 있는 것만 설치한다. 그 밖의 패키지가 필요하면 사용자에게 먼저 묻는다.

## 6. 파일 동시 수정 규칙

| 바꾸는 것 | 함께 바꿀 것 |
| --- | --- |
| 환경 변수 추가·변경 | `.env.example`(설명 주석 포함), README "환경 변수" |
| 테이블·열 | `supabase/migrations/`의 새 SQL, `quote.ts` 스키마, 조회·저장 코드와 테스트, PRD "데이터 모델" |
| 금액 계산 규칙 | 계산 함수 + 테스트, PRD "금액 계산 규칙" |
| 라벨 | 라벨 모듈, PRD "국문 라벨" |
| 오류·찾을 수 없음 문구 | `error.tsx`와 `global-error.tsx` 동시(같은 문구 유지), PDF 404·503 안내 문구 |
| 사이트명·설명 | `src/config/site.ts`만(메타·헤더·푸터·robots·sitemap이 참조) |
| 요구사항 변경 | **PRD 먼저**, 그다음 ROADMAP·코드 |
| Task 시작·완료 | `docs/ROADMAP.md`의 해당 Task 상태·"현재 상태"·기능별 작업 추적 표, `tasks/XXX-*.md` |
| 결정 필요 항목 확정 | ROADMAP의 결정 필요 항목 표(결정·날짜) + PRD 해당 절(`[가정]` 제거 또는 "미결정 사항" 갱신) |
| 라우트·레이아웃 구조 | `CLAUDE.md` "라우트와 레이아웃", README "폴더 구조" |
| 프로젝트 규칙 변경 | `CLAUDE.md`, 필요하면 `.claude/agents/dev/code-reviewer.md` 체크리스트, 이 파일 |

## 7. 테스트·검증 규칙

- 검증 순서(생략 금지): `npm run typecheck` → `npm run lint` → `npm run format:check` → `npm run test:run` → `npm run build`.
- 테스트는 대상 파일 옆 `*.test.ts`. 환경은 `node`. 컴포넌트 렌더링 테스트 도구는 없으므로 화면 동작은 **함수의 반환값**([U])과 Playwright MCP([P])로 확인한다.
- 찾을 수 없음·오류 화면: **상태 코드는 HTTP 요청으로, 문구는 브라우저로** 확인한다.
- 테스트 데이터는 전부 가짜 값. 실제 고객명·금액·사업자 정보 금지.
- 코드 변경 후 검증 통과 → `code-reviewer` 서브에이전트 실행 → Critical 수정 후 재검증. 문서·설정만 바뀌면 생략.
- Task 005에서 기존 포맷 오류 3건을 해결했다. `.mcp.json`은 검사하고 Shrimp가 자동으로 관리하는 `shrimp_data/`는 제외한다.

## 8. 작업 흐름

1. `docs/ROADMAP.md`에서 Task 번호·선행 Task·결정 필요 표시를 확인한다. 선행 Task가 끝나지 않았으면 시작하지 않는다.
2. `tasks/XXX-description.md`를 만든다(`tasks/000-sample.md` 형식). 포함: 명세, 관련 파일, PRD 수용 기준([U]/[P]/[M] 표기 유지), 구현 단계. 데이터·업무 로직 작업은 `## 테스트 체크리스트`(Vitest 케이스 + Playwright MCP 시나리오) 필수.
3. shrimp 작업으로 나눌 때는 작업 이름·설명에 ROADMAP Task 번호를 넣어 추적한다.
4. 구현 → 7절 검증 → `code-reviewer` → 작업 파일 체크박스와 변경 요약 갱신 → ROADMAP 상태 ✅·`See:` 경로 갱신.
5. **각 Task를 마치면 멈추고 사용자 지시를 기다린다. 커밋은 사용자가 요청할 때만** 한다. 커밋 형식은 `<이모지> <타입>: <설명>`(`.claude/commands/git/commit.md`).

## 9. AI 판단 기준

- PRD `[가정]` 또는 "미결정 사항" 항목 → PRD의 "지금의 처리"대로 구현하고 **임의로 확정하지 않는다**. 결과 보고에 "결정 필요"로 적는다.
- 착수 전 결정이 필요한 항목(ROADMAP의 결정 필요 항목 표) → 해당 Task 시작 전에 사용자에게 묻는다.
- PRD와 CLAUDE.md·ROADMAP이 충돌 → 요구사항은 PRD, 버전·명령어·코드 규칙은 CLAUDE.md.
- 문서에 경로·파일명이 없는 신규 모듈 → 2절 배치 규칙에 맞는 위치를 고르고 작업 파일에 기록한다.
- 실제 값(공급자 정보·로고·문의처)이 필요 → 가짜 값 또는 `TODO`로 두고 지어내지 않는다.
- PDF 검증 실패 → 대안으로 바로 바꾸지 말고 PRD 수정안을 사용자에게 제시한다.
- 고객 링크의 실패를 어떤 화면으로 보낼지 애매 → 토큰·상태 문제는 `notFound`, 데이터베이스·데이터 문제는 `error`.

## 10. 금지 사항

- 실제 고객·금액·사업자 정보, `docs/private/`의 내용과 파일명을 코드·테스트·문서·작업 파일·커밋 메시지에 쓰기.
- 공유 토큰 전체, `SUPABASE_SECRET_KEY`, 내부 ID를 브라우저 응답·로그에 노출. 비밀 값에 `NEXT_PUBLIC_` 붙이기.
- RLS를 끄거나, 로그인하지 않은 사용자에게 테이블을 여는 정책 만들기.
- 내부 ID나 문서번호를 공유 토큰 대신 받아들이는 분기 만들기.
- 고객 견적서·찾을 수 없음·오류 화면에 이동 메뉴·"홈으로" 링크·로그인 링크 추가(안내 페이지의 작은 로그인 링크만 PRD에 따라 허용).
- `unstable_cache` 사용, `robots.ts`에서 고객 링크 경로 차단, `sitemap.ts`에 고객 링크 경로 추가.
- 화면·PDF·Excel에서 금액을 따로 계산(4.3절의 Excel 수식은 예외).
- `src/components/ui/`에 업무 로직 넣기, 하위 계층에서 상위 계층 import.
- 사용자 요청 없이 커밋·푸시, 다음 Task로 자동 진행.
- PRD에 없는 기능(MVP 이후 목록 포함) 구현.
