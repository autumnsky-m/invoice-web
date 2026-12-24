# 견적서 작성·발행 웹앱

웹에서 견적서를 작성·관리하고, 링크 하나로 고객에게 전달하는 MVP입니다.

> 요구사항의 원본은 [`docs/PRD.md`](./docs/PRD.md)입니다. 이 문서는 요약이며, 내용이 다르면 PRD를 따릅니다.
> 로컬 개발 서버에서 견적을 만들고 저장·복제·발행한 뒤 공유 링크에서 보고 있는 안을 PDF로 내려받을 수 있습니다. 저장한 견적은 새로고침하거나 개발 서버를 다시 시작해도 유지됩니다. 회원가입·로그인과 회원 관리는 예시로 동작합니다.

`npm run dev`로 실행하고 `/quotes`에서 **새 견적**을 누르면 미분류 견적 한 건이 바로 생깁니다. 폴더에서 시작하면 행사명에 폴더명이 미리 채워집니다. **행사 개요 저장**은 현재 양식에만 적용됩니다. 상단 **임시저장** 또는 **발행**에 성공하면 견적과 모든 안·품목이 저장되고 같은 행사명의 견적이 한 폴더에 모입니다.

저장 전 변경 내용은 **같은 브라우저**에 견적별로 자동 보관됩니다. 견적을 다시 열면 **불러오기**로 작성을 이어가거나 **버리기**로 보관한 내용을 지울 수 있습니다. 두 동작 모두 서버의 견적은 그대로 둡니다. 임시저장 또는 발행에 성공하면 해당 복구본이 삭제됩니다.

**발행**하면 한국 날짜와 당일 순번으로 문서번호가 붙습니다. 발행 중에는 본문 수정과 휴지통 이동이 잠기며 별칭 변경과 복제는 가능합니다. **링크 복사**를 누른 뒤 같은 컴퓨터의 시크릿 창에서 주소를 열면 로그인 없이 발행본을 볼 수 있습니다. 현재 개발 서버의 `localhost`와 `127.0.0.1` 주소는 해당 컴퓨터에서만 열립니다.

**발행 취소**를 확인하면 다음 조회부터 기존 링크가 404 안내를 표시합니다. 수정하고 다시 발행하면 문서번호와 링크는 유지하고 공급자 정보는 최신 저장값을 사용합니다. 공유 주소를 가진 사람은 발행 중인 견적을 열 수 있으므로 주소를 공개된 곳에 올리지 마세요.

폴더나 견적의 **더보기 → 휴지통으로 이동**을 누르면 왼쪽 **휴지통**(`/trash`)에서 복원하거나 영구 삭제할 수 있습니다. 발행 중인 견적이 포함되어 있다면 먼저 발행을 취소해 주세요. 삭제한 폴더를 열면 견적을 하나씩 복원할 수 있습니다. 같은 이름의 폴더가 있으면 기존 견적을 유지한 채 합칩니다.

직접 만든 빈 폴더, 견적 별칭, 공급자 정보는 개발 서버를 다시 시작해도 남습니다. 같은 탭에서 폴더를 새로고침하면 해당 위치로 돌아갑니다. 행사명은 주소에 표시되지 않습니다.

**휴지통은 이동 후 30일(720시간) 동안 보관합니다.** 이동 직후에는 알림의 **실행 취소**로 복원할 수 있습니다. 이동한 견적의 브라우저 복구본은 지워집니다. 영구 삭제를 확인하거나 보관 기간이 지나면 복원할 수 없습니다.

개발 서버를 다시 시작해도 휴지통은 유지됩니다. 로컬 저장소는 서버 시각으로 만료를 판정하고 다음 조회·변경 전에 해당 기록을 지웁니다. 로그인 연동 전까지 처리자는 ‘로컬 운영자’로 표시합니다.

운영자용 **견적 별칭**은 입력칸을 벗어나거나 Enter를 누르면 저장됩니다. Esc를 누르면 편집을 취소하고, 비워서 저장하면 행사명이 표시됩니다. 목록에서는 **더보기 → 별칭 변경 → 저장**으로 바꿉니다. 발행한 견적도 별칭을 바꿀 수 있습니다.

## 프로젝트 개요

- **목적**: 견적서를 웹에서 작성·관리하고 링크로 고객에게 전달합니다. 최종 목표는 AI로 작성을 자동화하는 것이며, 직접 작성하는 기능을 먼저 완성합니다.
- **사용자**: 승인된 일반 회원과 관리자, 링크로 견적서를 받는 고객
- **범위**: 국문·원화 견적과 승인제 회원 관리를 지원합니다. 클라우드 저장과 인증은 Supabase 연동 단계에 구현합니다. AI 초안 작성, 영문·외화, 고객 서명·견적 메일 전송은 MVP 이후에 다룹니다.

## 주요 화면

| 화면 | 역할 | 상태 |
|---|---|---|
| 회원가입·로그인 | Google 가입·로그인, 승인 상태(이메일 가입·비밀번호 화면은 MVP 이후) | 입력 검사, 오류와 인증 안내, Google 신청 예시 |
| 내 계정 | 프로필 편집, 비밀번호 변경, Google 계정 연결·해제, 회원 탈퇴 | 이름과 사진 변경, 본인 재확인과 탈퇴 동의 예시 |
| 팀원 목록 | 이용 중인 팀원 조회 및 표시 이름 검색 | 사진·표시 이름·역할 및 본인 표시 |
| 대표 관리자 센터 | 관리 현황, 회원 관리, 권한 관리, 처리 이력 | 대표만 직접 주소로 접근. 수신자는 내 계정에서 이관 수락·거절 |
| 프로젝트 | 행사명별 폴더와 견적 관리 | 새 폴더 만들기, 자동 분류, 미분류 견적, 검색, 별칭 변경, 복제·휴지통 이동 |
| 휴지통 | 삭제한 견적·폴더 관리 | 30일 보관, 폴더 내 개별 처리, 복원과 영구 삭제 |
| 견적 작성·수정 | 행사 개요와 견적 내역 편집, 자동 계산, 저장, 발행, Excel 내보내기 | 구분별 소계와 총액 계산, [입력 검사](tasks/010-quote-check.md), 임시저장과 다시 열기, 브라우저 자동 보관과 복구, [발행·취소와 링크 복사](tasks/015-publish.md). Excel은 준비 중 |
| 공급자 정보 설정 | 견적서에 공통으로 들어가는 우리 회사 정보 | 8칸 입력과 미리보기, 형식 검사, 저장·변경 취소, 작성 화면과 공유 |
| 고객 견적서 | 링크 열람, 안 탭 전환, PDF 다운로드 | 발행본의 안별 품목·금액 전환, 분류별 소계, 만료 표시와 모바일 카드. 선택한 안의 PDF 다운로드 |
| 견적서 PDF | 현재 안 1개를 A4 PDF 파일로 내려줌 (화면 없는 파일 응답) | 한글 A4 세로, 반복 표 머리글과 쪽수, 발행 당시 공급자 정보와 만료 표시 |
| 안내 · 찾을 수 없음 · 오류 | 첫 화면과 열 수 없는 링크, 일시적인 장애 안내 | 국문 안내, 첫 화면 로그인 링크, 일반·전역 오류의 다시 시도와 담당자 문의 안내 |

첫 화면(`/`)의 로그인 링크로 회원 로그인 화면을 엽니다. 잘못된 주소, 이전 예시 주소, 작성 중이거나 발행을 취소한 견적은 같은 안내를 표시합니다. 저장소에 문제가 있으면 **다시 시도**를 누를 수 있습니다. 담당자 연락처는 배포 전에 확정합니다. [고객 링크 검증](tasks/016-customer-link.md)

공급자 정보는 `/supplier`와 견적 작성 화면에서 수정할 수 있습니다. 저장하면 작성 중인 견적에 공통으로 적용되며, 발행한 견적은 발행 당시 정보를 유지합니다. 사업자 등록번호·전화·팩스에는 숫자와 하이픈(-)만 허용하고, 빈칸은 견적서에서 숨깁니다. 법인명은 견적을 발행할 때 필요합니다.

`/login`과 `/signup`에서 이메일 입력 검사와 Google 가입 안내를 확인할 수 있습니다. 실제 비밀번호를 입력하지 마세요. MVP는 Google 로그인만 연결하고 메일을 보내지 않으므로, 이메일 화면은 Supabase 연동 때 숨깁니다. 권한 검사도 같은 단계에 연결합니다. [Google 공식 자료 기반 설정 가이드](docs/GOOGLE_AUTH_SETUP.md)에 준비할 값과 검증 순서를 정리했습니다.

로컬 개발 서버에서 [관리자 센터](http://127.0.0.1:3000/admin)는 주소로만 엽니다. 업무 메뉴에는 관리자 링크를 두지 않습니다. 기본 예시는 대표 관리자이고, 일반 관리자와 회원은 직접 주소를 입력해도 프로젝트로 돌아갑니다. 실제 인증 연동 전에는 운영 빌드에서 관리 화면을 차단합니다.

[대표 관리자 센터](tasks/008-owner-center.md)의 회원 관리에서 가입 승인·거절·이용 중지·재활성화를, 권한 관리에서 관리자 지정·해제와 대표 관리자 이관 요청을 진행합니다. 이관 기한은 7일이며 메일은 보내지 않습니다. 로컬 서버의 `ACCOUNT_PREVIEW_MEMBER` 값은 `admin`(대표), `manager`(내 계정에서 이관 수신), `former-owner`(이전 대표), `member` 또는 `google`(일반 회원)입니다. 각 시나리오는 독립적이며 실제 권한이 바뀌지 않습니다. 수신자 예시의 응답만 해당 브라우저 세션과 개발 서버가 유지되는 동안 주소를 다시 열어 확인할 수 있습니다.

[회원 삭제](tasks/008-member-removal.md)는 `/admin/users`에서 확인합니다. 이용 중지 회원은 재활성화하거나 삭제할 수 있습니다. 삭제하면 즉시 탈퇴 처리하고 30일 후 회원 목록에서 영구 삭제합니다. 거절 건은 직접 영구 삭제하거나 거절 후 30일이 지나면 자동으로 삭제합니다. 회사 자료와 익명 이력은 유지합니다. 현재는 화면 예시로, 새로고침하면 변경이 초기화됩니다.

[프로필과 회원 탈퇴](tasks/008-account-profile.md)는 같은 탭의 운영자 화면에서만 동작합니다. 프로필 수정에서 JPG·PNG·WebP 사진(5MB 이하)의 위치와 확대 비율을 조절하고 적용한 뒤 이름과 함께 저장합니다. 새로고침하거나 로그인 화면으로 이동하면 변경값이 초기화됩니다. 대표 관리자는 상대방이 이관을 수락해야 탈퇴할 수 있습니다. `ACCOUNT_PREVIEW_MEMBER=member` 또는 `google`로 실행하면 본인 확인부터 최종 동의, 로그인 화면 이동까지 확인할 수 있습니다. 실제 사진 업로드나 회원 탈퇴는 진행되지 않습니다.

프로필이나 톱니바퀴를 누르면 **내 계정**과 **[팀원 목록](tasks/008-team-directory.md)** 메뉴가 열립니다. `/account/team`은 승인된 예시 팀원만 보여 주며 다른 사람의 가입 이름과 이메일은 검색할 수 없습니다. 내 이름과 사진은 같은 탭에서 저장하면 바로 반영됩니다. 관리자 센터의 예시 변경은 연동하지 않습니다.

견적 내역에서 **행 추가**로 새 항목을 만들고 **내역 추가**로 같은 항목에 세부 내역을 붙입니다. 같은 구분에서 바로 위 항목과 이름이 같으면 더보기에서 **위 항목에 합치기**를 선택할 수 있습니다. 내역별 순서 변경, 분리와 삭제도 더보기에서 합니다.

**금액**을 누르면 수량·일수·단가가 비어 있어도 0원 이상 정수를 직접 입력할 수 있습니다. Enter 또는 다른 칸 클릭으로 적용하고 Esc 또는 빈칸으로 취소합니다. 합계 제외를 해제하면 기존 값이 돌아옵니다. 직접 입력을 해제하려면 **자동 계산으로 복원**을 누르세요. 고객에게는 단가와 적용 금액이 보이며 할인 설명은 비고에 적습니다.

견적 내역에서 안을 선택하고 **이름 변경**을 누르면 각 안에 원하는 이름을 붙일 수 있습니다. 발행 후에는 발행을 취소해야 변경할 수 있습니다.

**되돌리기**와 **다시 실행**은 한 견적의 모든 안에서 최근 10단계를 공유합니다. 구분 전체를 삭제해도 한 번에 복구할 수 있습니다. 삭제 직후에는 알림에서도 **되돌리기**를 누를 수 있습니다. 한 칸에서 연속으로 입력한 내용은 한 단계로 묶입니다. 입력칸 밖에서는 Ctrl+Z로 되돌리고 Ctrl+Y 또는 Ctrl+Shift+Z로 다시 실행합니다. Mac에서는 Ctrl 대신 ⌘를 사용합니다.

행사 개요, 계산 조건, 별칭, 공급자 정보는 되돌리기 대상에서 제외됩니다. 임시저장 후에도 같은 화면에서는 편집 기록이 유지됩니다. 복구한 내용을 저장하려면 상단 **임시저장**을 다시 누르세요. 새로고침하거나 작성 화면을 떠나거나 브라우저 복구본을 불러오면 편집 기록이 초기화됩니다.

고객 화면에서 안이 여러 개면 탭으로 비교합니다. 작성일에 유효일수를 더한 날까지 유효하며 한국 시간으로 다음 날부터 **유효기간 만료**가 표시됩니다. 만료 후에도 발행 중이면 내용을 볼 수 있습니다. 도장은 공급자 옆에 자리를 확보했습니다. **PDF 다운로드**를 누르면 보고 있는 안만 저장됩니다. 발행을 취소하면 기존 다운로드 주소도 닫히며 이미 받은 파일은 기기에 남습니다.

## 핵심 기능

| ID | 기능 | 설명 |
|---|---|---|
| F001 | 승인제 가입·로그인·접근 관리 | Google 로그인, 가입 승인, 업무 권한 확인 |
| F002 | 프로젝트·견적 관리 | 자동·직접 생성 폴더, 검색, 새 견적, 별칭 변경, 복제, 휴지통 이동·복원·영구 삭제 |
| F003 | 견적 작성·수정·저장 | 행사 개요와 견적 내역 표 편집, 한 번에 저장 |
| F004 | 여러 안 | 1안·2안 추가·복제, 고객 화면에서 탭으로 전환 |
| F005 | 금액 자동 계산 | 모든 화면과 파일이 같이 쓰는 계산 함수 하나 |
| F006 | 브라우저 임시저장 | 저장하지 않은 내용을 보관하고 되살림 |
| F007 | 공급자 정보 설정 | 한 번 입력해 모든 견적에 사용 |
| F008 | 발행·발행 취소·링크 복사 | 문서번호 부여, 고객 링크 생성, 잠금과 해제 |
| F009 | 공유 링크 접근 판정 | 발행된 견적 1건만 열고, 나머지는 모두 "찾을 수 없음" |
| F010 | 고객 견적서 보기 | 로그인 없이 열람, 모바일 대응 |
| F011 | 유효기간 만료 표시 | 내용은 그대로 두고 만료 표시 |
| F012 | PDF 다운로드 | 보고 있는 안을 A4 PDF로 생성 |
| F013 | Excel 내보내기 | 견적을 Excel 파일로 생성 |
| F014 | 검색·캐시 노출 차단 | 모든 화면에 noindex, 고객 화면은 캐시 금지 |
| F015 | 오류·찾을 수 없음 안내 | 내부 정보를 드러내지 않는 안내 |
| F016 | 첫 화면 안내 | 주소만 입력한 사람을 알맞은 곳으로 안내 |

세부 규칙(접근 판정, 금액 계산식, 데이터 모델, 수용 기준)은 PRD에 있습니다.

## 기술 스택

| 분류 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16.5.0 (App Router, Turbopack, `reactCompiler`, `typedRoutes`) · React 19.3.1 · TypeScript 5 |
| 스타일 · UI | Tailwind CSS 4.3.3 · shadcn/ui (`base-nova` 스타일, `@base-ui/react` 1.9) · lucide-react |
| 검증 · 날짜 | zod 4 · date-fns 4 (`ko` 로케일) |
| 테스트 | Vitest 5 (`node` 환경) |
| 테마 | HTML과 CSS에서 라이트 테마 고정 |
| PDF 생성 | `@react-pdf/renderer` 4.9.2와 [Pretendard 정적 글꼴](./assets/fonts/pretendard/LICENSE.txt) 두 굵기 |
| 도입 예정 | `@supabase/supabase-js`·`@supabase/ssr` (저장·로그인) — 아직 설치하지 않음 |

스타터킷에서 넘어온 유틸리티 라이브러리(react-hook-form, @tanstack/react-table, sonner, react-responsive, use-local-storage-state, usehooks-ts)도 설치되어 있습니다. 용도별 선택 기준은 아래 [훅 선택 기준표](#훅-선택-기준표)를 보세요.

## 시작하기

Node.js `22.12` 이상(또는 `24` 이상)이 필요합니다(`package.json`의 `engines`).

```bash
npm install
cp .env.example .env.local   # 환경 변수 파일 만들기
npm run dev                  # http://localhost:3000
```

### 환경 변수

`.env.example`에 필요한 값과 설명이 있습니다. 배포할 때는 로컬 전용 설정을 제외하고 호스팅 서비스에서 사용할 값을 등록하세요.

| 변수 | 설명 |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | 배포 주소. 메타데이터(OG) · sitemap · robots의 기준이 됩니다. **비워 두면 `localhost:3000`으로 나가므로 배포 전 꼭 설정하세요.** |
| `QUOTE_STORE_DIR` | 로컬 개발 전용 견적 저장 폴더입니다. 기본값은 프로젝트 루트의 `.data`이며 자동 확인에는 별도 폴더(예시 `.data-check`)를 사용합니다. 운영 환경에서는 사용할 수 없습니다. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 주소 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase 공개용 키(`sb_publishable_…`). 브라우저에 노출되어도 됩니다. |
| `SUPABASE_SECRET_KEY` | Supabase 비밀 키(`sb_secret_…`). 접근 제한을 건너뛰므로 서버에서만 씁니다. **공유하거나 `NEXT_PUBLIC_`을 붙이지 마세요.** |
| `SLACK_WEBHOOK_URL`, `SLACK_MENTION_USER_ID` | (선택) Claude Code Slack 알림용. 앱은 쓰지 않습니다. 아래 "Claude Code Slack 알림" 참고 |

Supabase 값은 [Task 020](tasks/020-supabase-project.md)에서 `.env.local`에 직접 입력합니다. 로그인을 연결하기 전까지 앱은 이 값을 사용하지 않습니다.

## 개발 상태

- ✅ 스타터킷 정리: 예제 화면 제거, 로고만 있는 헤더·푸터, 라이트 테마 고정
- ✅ 정적 화면: 안내, 찾을 수 없음, 오류
- ✅ 새 방향의 PRD·로드맵 작성 (2026-12-22)
- ✅ [시험용 견적 저장소](tasks/011-a-quote-store.md)에서 견적 생성·조회·목록·저장·복제를 검증했습니다. 한 개발 서버에서 같은 폴더를 사용하며 견적은 `store.json` 한 파일에 기록합니다. 같은 폴더를 여러 서버에서 동시에 사용하지 마세요.
- ✅ [견적 작성·목록 연결](tasks/011-b-quote-screens.md)로 `/quotes`에서 작성한 견적을 `/quotes/[id]`에서 다시 열 수 있습니다. 복제본은 별도 견적으로 저장합니다.
- ✅ [브라우저 자동 보관과 복구](tasks/012-browser-draft.md)는 행사 정보·계산 조건·안·품목을 보관합니다. 별칭과 공급자 정보는 제외합니다. 로그아웃 시 삭제는 Task 022에서 연결합니다.
- ✅ [프로젝트 폴더·별칭·공급자 정보 저장](tasks/013-a-project-supplier.md)을 연결했습니다. 견적 본문의 수정 시각과 브라우저 복구본은 유지합니다.
- ✅ [휴지통 저장](tasks/013-b-trash.md)을 연결했습니다. 부분 복원, 동명 폴더 합치기, 영구 삭제와 720시간 만료를 검증했습니다.
- 화면 → 기능(시험용 저장소) → Supabase 연동·로그인 → 배포 → AI 자동화 순서로 진행합니다.

작업 단위(Task)와 진행 상태, 결정이 필요한 항목은 [개발 로드맵](./docs/ROADMAP.md)에서 관리합니다.

## 문서

- [PRD](./docs/PRD.md) — 요구사항 원본
- [개발 로드맵](./docs/ROADMAP.md) — Phase·Task별 개발 순서, 진행 상태, 결정 필요 항목
- [개발 지침](./CLAUDE.md) — Claude Code와 개발자가 따르는 규칙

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
| `npm run check-all` | 타입·린트·포맷 검사와 단위 테스트를 순서대로 실행 |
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
│  ├─ layout.tsx               # 공통 루트, Noto Sans KR · 메타데이터 · Providers
│  ├─ (operator)/              # 프로젝트·견적·휴지통·공급자·내 계정
│  ├─ admin/                   # 대표 관리자 전용 현황·회원·권한·이력
│  ├─ (public)/                # 안내·가입·인증·상태·고객 견적서, 메뉴 없는 헤더·푸터
│  ├─ globals.css              # 테마 색상 변수 (:root = 라이트, .dark = 다크. 지금은 라이트 고정)
│  ├─ error.tsx / global-error.tsx / not-found.tsx   # 국문 오류 · 찾을 수 없음 화면
│  └─ robots.ts / sitemap.ts
├─ components/
│  ├─ ui/                      # L1 shadcn 원본 컴포넌트
│  ├─ common/                  # L2 공통 블록, 안내·오류 본문 틀과 문의처
│  ├─ layout/                  # L3 운영자 메뉴·머리글, 공개 화면 틀
│  ├─ sections/quote-editor/   # L4 견적 작성 폼·정보 카드·안 탭·품목표·요약
│  ├─ sections/quote-list/     # L4 프로젝트 폴더·견적 검색·표·행 메뉴
│  ├─ sections/customer-quote/ # L4 고객 견적서 상단·안 선택·품목·합계
│  ├─ forms/                   # L4 가입·로그인·비밀번호·공급자 설정·공통 공급자 입력과 미리보기
│  └─ providers/               # 전역 테마·툴팁·토스트와 폴더 탐색·회원 상태
├─ config/
│  ├─ site.ts                  # 사이트 이름 · 설명 · URL
│  ├─ fonts.ts                 # 루트 레이아웃과 전역 오류 화면에서 공유할 글꼴
│  └─ breakpoints.ts           # 반응형 기준값
├─ hooks/use-mobile.ts         # 모바일 여부 (react-responsive 기반)
└─ lib/
   ├─ validations/             # Zod 견적·안·품목·공급자와 가입·인증 입력 검사
   ├─ quote/                   # 국문 라벨과 금액·고객 공개용 타입
   ├─ quote-store/             # 서버 전용 시험용 견적 저장소
   ├─ mock/                    # 인증 연동 전 계정·회원 예시
   ├─ utils.ts                 # cn() 클래스 병합 · isActivePath() 메뉴 활성 판정
   └─ format.ts                # 날짜 · 통화 · 숫자 포맷 (format.test.ts = 테스트 예시)
```

괄호로 감싼 폴더는 주소에 나타나지 않는 **라우트 그룹**입니다. 운영자 페이지에는 사이드바가 있고 공개 페이지와 루트 오류·404 화면에는 `PublicShell`이 헤더와 푸터를 한 번씩 표시합니다.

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
| L4 Section | `components/sections/`, `components/forms/` | 견적 작성 폼처럼 페이지를 구성하는 큰 영역 |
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

운영자 페이지는 `src/app/(operator)/`, 공개 페이지는 `src/app/(public)/` 아래에 폴더와 `page.tsx`를 만듭니다. 그룹 레이아웃이 제공하는 메뉴와 헤더·푸터는 페이지에 중복해서 넣지 않습니다.

```tsx
// src/app/(operator)/example/page.tsx → /example
import type { Metadata } from "next"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"

export const metadata: Metadata = { title: "예시" }  // 탭 제목: "예시 | 견적서 열람·PDF 다운로드"

export default function ExamplePage() {
  return <OperatorPageHeader title="예시" description="페이지 설명" />
}
```

검색엔진 차단(noindex)은 루트 `layout.tsx`의 `metadata.robots`가 일반 화면에 적용합니다. 루트를 대체하는 전역 오류 화면에는 별도로 선언합니다(PRD F014). 같은 이유로 `src/app/sitemap.ts`는 비어 있으며, 공유 토큰이 들어가는 고객 링크는 특히 넣지 않습니다(PRD 접근 규칙). 고객용 화면에는 이동 메뉴를 두지 않습니다.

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
3. 각 입력을 `Controller` + `Field`로 감쌉니다. `src/components/forms/login-form.tsx`와 `supplier-fields.tsx`를 참고합니다.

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

PRD에 따라 **라이트 테마로 고정**합니다. `layout.tsx`에서 처음부터 `<html>`에 `light` 클래스를 적용하고 `globals.css`의 `:root`에서 `color-scheme: light`를 지정합니다. 모바일 상단 바는 `viewport.themeColor`, 토스트는 `providers.tsx`의 `Toaster theme="light"`로 맞춥니다.

## 참고 사항

- **Next.js 16 변경점:** `error.tsx`·`global-error.tsx`의 props는 `{ error, retry }`입니다. `LayoutProps<"/">`, `PageProps<"/x">`는 import 없이 쓰는 전역 타입입니다.
- **오류 화면 2단계:** 일반 페이지 오류는 `error.tsx`, 루트 레이아웃까지 실패하면 `global-error.tsx`가 표시됩니다. `global-error`는 루트 레이아웃과 테마 프로바이더를 대신하므로 항상 라이트 테마로 표시됩니다.
- **줄바꿈:** `.gitattributes`로 모든 텍스트 파일을 LF로 통일합니다. Windows에서도 `npm run format:check` 결과가 같습니다.
- **TanStack Table v9:** 사용할 기능을 `tableFeatures({...})`로 명시적으로 등록합니다. 예제: `git show b075f41:src/components/sections/dashboard/data-table-columns.tsx` (스타터킷 원본)
- **날짜와 hydration:** 날짜만 필요한 값은 `"2026-12-07"` 형태 문자열로 두고 `lib/format.ts`의 `formatDate`로 표시하세요. 서버와 브라우저의 시간대가 달라도 같은 날짜가 나옵니다.
- **`loading.tsx`를 두지 않는 이유:** 로딩 화면이 먼저 전송되면 없는 링크도 404가 아닌 200으로 응답합니다(`node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md`의 Status codes). 견적서 경로에는 로딩 화면을 적용하지 않습니다.
