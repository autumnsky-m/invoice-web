# Phase 3: Supabase 연동 계획 (Task 020~024)

## Context

2단계까지 화면과 기능을 만들었지만 견적은 내 컴퓨터의 `.data/`에 저장되고, 로그인과 회원은 예시 데이터입니다. 3단계에서 저장과 로그인을 Supabase로 바꿉니다. 끝나면 승인된 회원만 Google 계정으로 로그인해 견적을 관리하고, 고객은 지금처럼 로그인 없이 링크를 엽니다. 기존 화면의 모양은 유지합니다.

### 확정한 내용 (2026-12-23)

| 항목 | 결정 |
| --- | --- |
| Supabase 프로젝트 | **새로 1개** 만들어 시험과 업무에 함께 사용. 배포 전에 시험 데이터를 모두 지움. `linktree.ai`는 다른 프로젝트이므로 건드리지 않음 |
| 가입·로그인 | MVP는 **Google만**. 이메일 가입·비밀번호 화면은 숨겨 두고, 카카오와 함께 나중에 결정 |
| 승인 안내 | 메일 없음. 대표 관리자가 `/admin`에서 승인하고 신청자는 가입 상태 화면에서 확인 |
| 작업 순서 | 핵심 로그인 → 견적 저장소 교체 → 나머지 회원 기능 |

### Supabase 공식 문서에서 확인해 반영한 내용

- 서버에서는 `getSession()`을 믿지 않고 `getClaims()`로 로그인을 확인합니다. 이 값은 이용 중지나 세션 종료를 바로 알지 못하므로 **회원 상태를 요청마다 DB에서 다시 확인**합니다. ([Next.js](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [세션](https://supabase.com/docs/guides/auth/sessions))
- 테이블은 RLS와 별도로 접근 권한(GRANT)을 명시합니다. 새 함수는 기본적으로 누구나 실행할 수 있어 기본 권한부터 회수합니다. ([API 보안](https://supabase.com/docs/guides/api/securing-your-api))
- 키는 `sb_publishable_`과 `sb_secret_`을 씁니다. 예전 `anon`·`service_role` 키는 쓰지 않습니다.
- Storage 파일을 가진 사용자는 삭제에 실패하고, SQL로 지운 파일은 저장 공간에 남습니다. 파일은 서버가 비밀 키로 올려 소유자를 비워 두고 Storage API로 지웁니다. ([소유자](https://supabase.com/docs/guides/storage/security/ownership), [삭제](https://supabase.com/docs/guides/storage/management/delete-objects))
- 무료 프로젝트는 7일 동안 사용이 적으면 멈출 수 있고, 멈추면 고객 링크도 열리지 않습니다. 자동 백업은 유료 요금제에만 안내되어 있습니다. 결정 13번(Task 025)에서 다룹니다. ([일시정지](https://supabase.com/docs/guides/platform/free-project-pausing), [백업](https://supabase.com/docs/guides/platform/backups))

## 사용자가 할 일

| 시점 | 할 일 |
| --- | --- |
| 020 | Google Cloud에서 OAuth 클라이언트를 만들고 ID와 비밀값을 Supabase 화면에 직접 입력 |
| 020 | `.env.local`에 주소와 키 3개를 직접 입력. **비밀 키와 비밀번호는 대화에 붙여 넣지 마세요.** |
| 022-1 | 첫 Google 로그인과 가입 신청, 대표 관리자로 지정할 계정 확인, 휴대폰 인증 앱 등록 |
| 022-1 | 새로 필요한 2단계 인증 화면의 디자인 확인 |
| 023 | 공급자 정보와 로고·도장 다시 등록, `.data/`를 지우기 전에 필요한 견적이 있는지 확인 |
| 024 | 로그인부터 발행 취소까지 직접 확인 |

## 실행 순서

### 0. 문서와 작업 등록

- `feat/supabase` 브랜치에서 진행합니다. 지금 커밋되지 않은 Task 019 문서 변경은 섞이지 않게 먼저 따로 커밋할지 여쭙니다.
- `docs/PRD.md`: F001을 Google 전용 MVP로 고치고 이메일 가입·비밀번호·다른 이메일 연결·메일 알림을 "MVP 이후"로 옮깁니다. `author_id`는 회원 영구 삭제 후 비울 수 있게 바꿉니다.
- `docs/ROADMAP.md`: 결정 11번을 채우고, Task 022를 022-1·022-2로 나눠 순서를 고치고, "이메일·카카오 가입과 발송 서비스" 결정을 추가합니다. `docs/GOOGLE_AUTH_SETUP.md`의 이메일 부분은 "나중에"로 표시합니다.
- `tasks/020~024` 작업 파일을 만들고 Shrimp에 등록합니다.
- `CLAUDE.md`가 요구하지만 아직 없는 `npm run check-all`을 `package.json`에 추가합니다(typecheck → lint → format:check → test:run).

### 1. Task 020: 새 프로젝트 준비

1. Claude가 Supabase MCP로 새 프로젝트 `invoice-web`을 서울 리전에 만듭니다. 비용이 0원이 아니면 멈추고 여쭙니다. 이후 모든 MCP 호출 전에 대상이 새 프로젝트인지 확인합니다.
2. 사용자가 Google 로그인을 설정합니다. Google에는 `https://<새 프로젝트>.supabase.co/auth/v1/callback`, Supabase에는 `http://localhost:3000/auth/callback`과 `http://127.0.0.1:3211/auth/callback`을 등록합니다. Google 앱이 테스트 상태인 동안에는 로그인할 계정을 테스트 사용자로 추가합니다.
3. 인증 앱(TOTP)을 켜 두고 익명 로그인은 끕니다. 이메일 로그인은 **자동 시험 계정용으로 개발 중에만** 켜 두고(이메일 확인 필수), Task 025에서 끕니다.
4. Claude는 `.env.local`의 값이 채워졌는지만 확인합니다.

### 2. Task 021: 테이블·권한·함수

SQL은 `supabase/migrations/`에 남깁니다. Docker와 CLI를 쓰지 않으므로 적용 절차를 고정합니다.

> SQL 작성 → MCP `execute_sql`로 `begin … 시험 … rollback` 실행 → 통과하면 `apply_migration` → `list_migrations`의 버전으로 파일명 맞춤 → `get_advisors` 점검 → 타입 생성(`src/lib/supabase/database.types.ts`)

**구조**
- `public`에는 테이블과 앱이 부르는 함수만, 외부에 노출하지 않는 `private`에는 권한 확인 함수와 실제 처리 함수를 둡니다. 권한을 높여 실행하는 함수(`security definer`)는 `private`에만 두고 `search_path = ''`와 회원 확인을 넣습니다.
- 승인 회원에게는 업무 테이블의 **조회만** 허용하고 쓰기는 모두 함수로 합니다. `anon`에는 아무 권한도 주지 않습니다.
- 회원 ID는 로그인 사용자 ID와 분리합니다(`profiles.user_id`는 로그인 계정 삭제 시 비움). 견적·이력의 회원 참조도 `on delete set null`로 두고 비어 있으면 "탈퇴한 회원"으로 표시합니다. 자동 처리는 별도 열로 구분합니다.

**마이그레이션 4개**

| 파일 | 내용 |
| --- | --- |
| 기반·회원 | 기본 권한 회수, `profiles`, `member_events`, 가입 신청·승인·거절·중지·재활성화 함수, `is_approved_member()`, `is_owner_mfa()`(2단계 인증과 살아 있는 세션까지 확인), 대표 관리자 1명 제한 |
| 견적·발행 | `quotes`, `quote_plans`, `quote_items`, 순번 테이블, 생성·저장·발행·발행 취소·복제·별칭 함수, 고객 조회 함수(비밀 키 전용) |
| 폴더·휴지통 | `project_folders`, `trash_batches`, 이동·복원·영구 삭제 함수, 매시간 만료분을 지우는 `pg_cron` 작업 |
| 공급자·파일 | `supplier`, 비공개 저장 공간 `supplier-images`·`profile-photos`(용량·형식 제한), 이미지 버전 참조 |

**놓치기 쉬운 부분**
- 발행: 견적 행을 잠그고 본문 저장, 순번 증가, 공급자 사본 저장을 한 번에 처리합니다. 날짜는 한국 시간입니다. 순번이 100을 넘어도 잘리지 않아야 합니다(`lpad`는 뒤를 자름).
- 발행 중 수정: 함수뿐 아니라 트리거로도 막고 별칭과 발행 취소만 허용합니다.
- 폴더명: JavaScript와 Postgres의 공백 기준이 다르므로 `normalizeProjectName`(`src/lib/quote/projects.ts`)의 결과를 견적의 `project_name` 열에 함께 저장해 비교합니다.
- 휴지통: 예약 작업이 돌기 전이라도 720시간이 지나면 조회와 복원을 막습니다.

### 3. Task 022-1: 핵심 로그인

설치: `@supabase/supabase-js` 2.121.0, `@supabase/ssr` 0.12.7(버전 고정). 코드를 쓰기 전에 Next.js 내장 문서의 `proxy.md`와 Context7 문서를 확인합니다.

| 파일 | 역할 |
| --- | --- |
| `src/lib/supabase/server.ts`, `proxy.ts`, `admin.ts` | 요청별 서버 접속, 세션 갱신, 비밀 키 접속(`server-only`) |
| `src/proxy.ts` | 로그인하지 않은 사람을 `/login`으로 보냄. `/q/*`와 정적 파일은 제외 |
| `src/app/auth/callback/route.ts` | Google 복귀 처리. 이동할 주소는 앱 내부 경로만 허용 |
| `src/lib/auth/session.ts` | `getViewer()`, `requireMember()`, `requireOwner()`. `src/lib/mock/`을 대신하며 페이지·서버 액션·다운로드에서 모두 호출 |
| `src/lib/auth/actions.ts` | Google 로그인, 가입 신청, 로그아웃, 승인·거절·중지·재활성화 |
| `src/config/auth.ts` | 이메일 가입 사용 여부. 꺼져 있으면 가입·인증 안내·비밀번호 화면은 404, 로그인에는 Google 버튼만 표시 |

- 흐름: Google 로그인 → 신청 이력이 없으면 이름 확인 후 가입 신청(`google-application.tsx`) → 승인 대기 → 대표 관리자 승인 → `/quotes`. 주소만 입력하면 상태에 맞는 화면으로 보냅니다.
- 첫 대표 관리자는 사용자가 신청한 뒤 계정을 확인받아 한 번만 SQL로 지정합니다. 이메일은 저장소에 남기지 않습니다.
- `/admin`은 대표 관리자이면서 2단계 인증을 마친 경우에만 엽니다. 인증 앱 등록·확인 화면 `/account/mfa`를 새로 만듭니다. 기기 분실에 대비해 인증 수단을 2개 등록하도록 안내합니다.
- 회원·팀원·이력 화면은 이 단계에서 실제 데이터를 읽습니다. 아직 연결하지 않은 변경 버튼은 022-2까지 숨깁니다.
- 로그아웃은 이 기기만 종료하고 `clearQuoteDrafts`(`src/hooks/use-quote-draft.ts`)로 임시저장을 지웁니다.
- `next.config.ts`의 요청 기록 제외와 `no-store`를 `/auth/*`에도 적용합니다.

### 4. Task 023: 견적 저장소 교체

- `src/lib/quote-store/store.ts`의 함수 이름과 결과 모양은 그대로 두고 안쪽만 Supabase 호출로 바꿉니다. 화면 코드는 거의 바뀌지 않습니다.
- 그대로 쓰는 것: `checkForSave`·`checkForPublish`(`quote/check.ts`), `normalizeItems`(`quote/groups.ts`), `toQuoteListRow`(`quote/list.ts`), `calculatePlan`(`quote/calculate.ts`), 고객용 항목 추리기(`quote-store/customer.ts`), 이미지 검사(`quote-store/images.ts`).
- 운영자 기능은 로그인한 회원의 권한으로, 고객 조회만 비밀 키로 실행합니다. 고객 조회 함수는 발행본 1건의 공개 항목만 돌려주고 별칭·폴더·작성자는 제외합니다.
- DB 시각은 `toISOString()` 형식으로 통일합니다(브라우저 임시저장이 수정 시각을 비교함). 목록은 API의 행 수 제한에 잘리지 않게 나눠 읽습니다.
- 이미지는 업로드 → DB 저장 → 쓰지 않는 버전 삭제 순으로 처리하고, 중간에 실패하면 새로 올린 파일을 지웁니다.
- 연결 장애 시 고객 화면은 오류 안내, PDF는 503을 유지합니다.
- 확인이 끝나면 파일 저장 코드, `schema.ts`, `src/lib/mock/`, `ACCOUNT_PREVIEW_MEMBER`, `QUOTE_STORE_DIR`을 지웁니다. `.data/`는 **필요한 견적이 있는지 여쭌 뒤** 지웁니다.

### 5. Task 022-2: 나머지 회원 기능

기존 규칙(`src/lib/members.ts`, `ownership.ts`, `member-retention.ts`)을 기준으로 DB 함수를 만들고 `member-preview-provider.tsx`의 예시 처리를 바꿉니다.

1. 표시 이름과 프로필 사진 저장, 팀원 목록 반영
2. 관리자 지정·해제, 대표 이관(요청·취소·거절·수락, 168시간 만료, 대기 1건 제한)
3. 탈퇴, 이용 중지 회원 삭제, 거절 신청 즉시 삭제. 상태 변경 → 사진 삭제 → 로그인 계정 삭제 순으로 하고 실패한 단계는 작업 목록에 남겨 재시도
4. 720시간 후 영구 삭제: DB는 `pg_cron`, 남은 파일은 예약된 Edge Function이 정리. 이 호출에는 프로젝트 비밀 키 대신 전용 암호를 사용
5. 로그인 이력, 다른 기기 로그아웃, 인증 앱 분실 시 복구 절차(가이드에 기록)

중요한 작업의 본인 재확인은 비밀번호 대신 **같은 Google 계정으로 다시 로그인**하는 방식으로 합니다. 서버가 10분 이내의 로그인인지와 같은 계정인지 확인합니다.

### 6. Task 024: 전체 재확인

- PRD 수용 기준의 [U]·[P] 전체와 ROADMAP Task 024 항목 중 Google 전용에 해당하는 부분을 확인합니다.
- `build` 후 `start`로 실행해 브라우저로 간 데이터와 기록에 비밀 키·작성자·전체 토큰이 없는지, 고객 화면과 PDF의 `no-store`와 검색 제외가 유지되는지 봅니다.
- Task 025로 넘길 일: 시험 데이터·계정·순번 삭제, 이메일 로그인 끄기, Google 앱 게시, 운영 주소 등록, 요금제 결정, 배포 후 시험 환경을 어떻게 둘지 결정.

## 검증 방법

| 대상 | 방법 |
| --- | --- |
| 권한·함수 | `supabase/tests/*.sql`(pgTAP)을 되돌리는 트랜잭션에서 실행. 비로그인·승인 대기·이용 중지·승인·대표(1단계/2단계)별 허용과 차단, 순번 테이블 직접 접근 차단, 실패 시 순번까지 취소, 한국 날짜와 720시간 경계 |
| 저장소 | `npm run test:db`를 새로 만들어 시험 계정으로 실제 프로젝트에 실행. 기존 `store.test.ts`의 동작을 옮기고 동시 발행 시 번호 중복과 발행·휴지통 이동의 경합 확인. 만든 데이터는 끝나면 삭제하고, 환경 변수로 허용했을 때만 실행 |
| 화면 | Playwright로 Task 011·013·015·016 시나리오와 승인 전 차단, 로그아웃 후 재접근 차단 확인. Google 로그인 화면은 사용자가 직접 진행 |
| 코드 | 단계마다 typecheck → lint → format:check → test:run → build, 이후 `code-reviewer` 실행 |
| Supabase | 마이그레이션마다 `get_advisors`의 보안·성능 경고 확인 |

각 단계가 끝나면 결과를 보고하고, 커밋과 병합은 요청하실 때만 합니다.
