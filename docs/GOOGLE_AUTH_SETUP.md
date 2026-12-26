# Google 로그인과 계정 연결 설정

이 문서는 Supabase 연동 단계(Task 020~024)에서 사용합니다. **MVP는 Google 로그인만 지원하고 메일을 보내지 않습니다**(2026-12-23 결정). 이메일 가입, 비밀번호, 다른 이메일 연결과 메일 발송은 [나중에 추가할 때](#6-나중에-추가할-때)에 모았습니다.

## 1. 로컬 설정과 복귀 주소 확인 · Task 020

### Supabase 비밀 키를 내 컴퓨터에 저장하기

1. [invoice-web의 API Keys](https://supabase.com/dashboard/project/ccfgvervzljbqtsueyjq/settings/api-keys)를 열고 상단 프로젝트 이름을 확인합니다.
2. **Secret keys**에서 `sb_secret_`로 시작하는 키의 복사 버튼을 누릅니다. 기존 키가 있으면 그대로 씁니다. 키가 없다면 **New secret key**로 서버용 키 하나를 만듭니다.
3. 편집기에서 프로젝트 맨 위 폴더의 `.env.local`을 엽니다. `SUPABASE_SECRET_KEY=` 뒤에 붙여 넣고 **Ctrl+S**로 저장합니다. 주소와 공개 키가 채워져 있으면 그대로 둡니다. `.env.example`에는 실제 값을 넣지 않습니다.
4. 비밀 키는 서버 전용입니다. Google에서 받을 **Client Secret**은 3절의 Supabase Google 설정에만 입력합니다. 두 비밀값 모두 채팅, 캡처, 저장소에 남기지 마세요. [Supabase API 키 안내](https://supabase.com/docs/guides/getting-started/api-keys)

### 로그인 후 돌아올 주소

Google 인증이 끝나면 **Google → Supabase Auth → 견적 앱** 순서로 돌아옵니다. 아래 표는 `invoice-web`의 개발 서버와 검토 서버에 맞춘 값입니다. 한 칸에 주소를 하나씩 넣습니다.

| 등록 위치 | 넣을 값 | 용도 |
| --- | --- | --- |
| Google 웹 클라이언트의 승인된 JavaScript 원본 | `http://localhost:3000` | 개발 서버입니다. 경로를 붙이지 않습니다. |
| Google 웹 클라이언트의 승인된 JavaScript 원본 추가 | `http://127.0.0.1:3211` | 검토 서버입니다. |
| Google 웹 클라이언트의 승인된 리디렉션 URI | `https://ccfgvervzljbqtsueyjq.supabase.co/auth/v1/callback` | Google이 Supabase로 응답합니다. 대시보드 Google 제공자 화면의 콜백 주소와 같은지 확인합니다. |
| Supabase Auth의 Site URL | 개발 중에는 `http://localhost:3000`, 배포할 때 확정된 HTTPS 원본으로 변경 | 기본 복귀 주소입니다. |
| Supabase Auth의 Redirect URLs | `http://localhost:3000/auth/callback` | 개발 서버로 돌아옵니다. |
| Supabase Auth의 Redirect URLs 추가 | `http://127.0.0.1:3211/auth/callback` | 검토 서버로 돌아옵니다. |

로그인을 시작한 서버로 돌아와야 합니다. 개발 서버와 검토 서버 모두 Google에 등록할 리디렉션 URI는 위의 한 개입니다.

Google은 요청한 리디렉션 URI가 등록값과 정확히 일치해야 합니다. 운영 환경에서는 Supabase에도 허용할 전체 경로를 개별 등록하고 개발 주소와 광범위한 와일드카드를 제외합니다. [Google 웹 서버 OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Supabase Google 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Supabase 복귀 주소](https://supabase.com/docs/guides/auth/redirect-urls)

## 2. Google Auth Platform 설정 · Task 020

1. [Google Cloud 콘솔](https://console.cloud.google.com/auth/overview)에서 상단의 프로젝트 선택 버튼을 누릅니다. 이 앱용 Google Cloud 프로젝트가 있으면 선택하고, 없으면 **새 프로젝트**로 만듭니다. 이름은 예를 들어 `invoice-web`으로 정합니다. Supabase 프로젝트를 추가로 만들 필요는 없습니다.
2. 처음이라면 **시작하기**를 누릅니다. 앱 이름과 지원 이메일을 입력하고, 회사 도메인 밖에서도 신청할 수 있도록 대상을 **외부**로 선택합니다. 담당자 연락처를 입력하고 생성을 마칩니다. 기존 설정은 **브랜딩**과 **대상**에서 확인합니다.
3. 테스트 상태에서는 **대상 → 테스트 사용자 → 사용자 추가**에서 로그인할 본인의 Google 이메일을 넣고 저장합니다. Google 테스트 사용자 등록과 앱 관리자의 가입 승인은 별개입니다. [동의 화면 구성](https://developers.google.com/workspace/guides/configure-oauth-consent) · [Google OAuth 정책](https://developers.google.com/identity/protocols/oauth2/policies)
4. **데이터 액세스**에서 신원 확인용 `openid`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile`을 확인합니다. Drive나 Gmail 접근 권한은 요청하지 않습니다. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [Supabase 권장 범위](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
5. [클라이언트](https://console.cloud.google.com/auth/clients)에서 **클라이언트 만들기 → 웹 애플리케이션**을 선택합니다. 위 표의 Google 원본 두 개와 Google 리디렉션 URI 한 개를 각각 등록하고 **만들기**를 누릅니다. 발급 창을 열어 둔 채 다른 탭에서 3절을 진행합니다. 이 앱용 웹 클라이언트가 이미 있으면 주소를 확인하고 기존 것을 씁니다. [Google 웹 클라이언트 만들기](https://developers.google.com/workspace/guides/create-credentials#web-application)

운영 공개 전에는 실제 홈페이지와 개인정보처리방침, 필요한 도메인 확인과 검증 절차를 완료합니다. 버튼은 [Google 브랜드 지침](https://developers.google.com/identity/branding-guidelines)에 맞춥니다. 현재 `public/google-signin.png`는 [Google 제공 파일](https://developers.google.com/static/identity/images/signin-assets.zip)의 웹용 밝은 아이콘입니다.

## 3. Supabase 프로젝트 설정 · Task 020~021

1. [invoice-web의 Google 설정](https://supabase.com/dashboard/project/ccfgvervzljbqtsueyjq/auth/providers?provider=Google)에서 **Enable Sign in with Google**을 켭니다. **Client IDs**에 Google의 **Client ID**, **Client Secret**에 Google의 **Client Secret**을 각각 붙여 넣고 **Save**를 누릅니다.
2. [URL Configuration](https://supabase.com/dashboard/project/ccfgvervzljbqtsueyjq/auth/url-configuration)에서 **Site URL**을 1절의 개발 서버 주소로 확인하고, **Redirect URLs → Add URL**로 앱 복귀 주소 두 개를 각각 추가합니다. 저장한 뒤 새로고침해서 세 주소가 남아 있는지 확인합니다. 이미 등록된 주소는 중복으로 넣지 않습니다.
3. **Authentication → Multi-Factor**에서 일회용 번호 인증(TOTP)이 켜져 있는지 확인합니다. 대표 관리자는 아래 절차에 따라 Google OTP를 등록합니다. [Supabase의 2단계 인증 안내](https://supabase.com/docs/guides/auth/auth-mfa/totp)
4. **Authentication**에서 새 사용자 가입을 허용하고 익명 로그인은 끕니다. 이메일 로그인은 자동 시험 계정용으로 개발 중에만 켜 두고 **Confirm email**을 켠 상태로 유지합니다. Task 025에서 이메일 로그인을 끕니다.

공개 설정 조회로 Google 로그인, 가입 허용, 익명 로그인, 이메일 자동 확인 상태를 점검할 수 있습니다. Site URL, 복귀 주소 목록과 TOTP는 대시보드에서 직접 확인합니다.

### 이후 앱 연동 시 주의 사항

- 앱에는 프로젝트 URL과 게시용 키를 설정합니다. 이 방식에서는 Google 클라이언트 비밀값을 Next.js에 넣지 않습니다. 인증 클라이언트에 RLS를 우회하는 Supabase 서버 비밀 키를 쓰지 않습니다. [Supabase Next.js 서버 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- 처음에는 본인 확인을 마친 회원 한 명의 고유 ID를 확인한 뒤 대표 관리자(`owner`)로 직접 지정합니다. 이후 지정과 이관은 `/admin/roles`에서 진행합니다. 회원 역할과 승인 상태는 서버에서 관리하는 `profiles`를 기준으로 확인합니다. 사용자가 바꿀 수 있는 프로필 메타데이터나 이메일 문자열로 권한을 부여하지 않습니다. 업무 테이블과 관리자 작업에도 [RLS 정책](https://supabase.com/docs/guides/database/postgres/row-level-security)을 적용합니다.

## 4. 첫 가입 신청 · Task 022-1a

1. 개발 서버가 실행 중일 때 [로그인 페이지](http://localhost:3000/login)를 열고 **Google로 계속하기**를 누릅니다. 서버가 꺼져 있다면 프로젝트 폴더의 터미널에서 `npm run dev`를 실행합니다.
2. 처음 대표 관리자로 사용할 Google 계정을 선택하고 동의 화면을 마칩니다. 앱으로 돌아오면 이메일과 이름을 확인한 뒤 **가입 신청**을 누릅니다.
3. **승인 대기 중입니다**가 표시되면 신청이 끝난 것입니다. 다시 로그인해도 같은 신청 상태를 확인할 수 있습니다. 이 프로젝트는 2026-12-24에 신청자 본인의 확인을 받고 최초 대표 관리자 지정을 마쳤습니다.
4. 로그인 실패를 문의할 때는 화면 안내 문구만 알려 주세요. 비밀번호, 인증 코드, 주소창의 전체 복귀 주소는 공유하지 마세요.

### 대표 관리자용 Google OTP 등록 · Task 022-1b

처음 한 번만 등록하세요. 이미 등록했다면 새로 로그인할 때 기존 Google OTP에 표시된 6자리 인증번호를 입력하면 됩니다.

1. 휴대폰에 구글 OTP를 설치하세요. 안드로이드는 [Google OTP](https://play.google.com/store/apps/details?hl=ko&id=com.google.android.apps.authenticator2), 아이폰은 [Google Authenticator](https://apps.apple.com/kr/app/google-authenticator/id388497605)입니다. 두 앱 모두 Google에서 제공합니다.
2. 컴퓨터에서 대표 관리자 Google 계정으로 로그인한 뒤 [관리자 센터](http://localhost:3000/admin)를 열고 **QR 코드 만들기**를 누르세요.
3. 휴대폰에서 Google OTP를 열고 **+ → QR 코드 스캔**을 선택하세요. 카메라로 컴퓨터 화면에 표시된 QR 코드를 비추세요.
4. 휴대폰에 표시된 6자리 인증번호를 컴퓨터 화면에 입력하고 **등록하고 관리자 센터 열기**를 누르세요. **관리 현황**이 열리면 완료입니다. 번호가 만료되면 새 번호를 입력하세요.

QR 코드와 인증번호는 다른 사람에게 공유하지 마세요. 별도 기기가 있다면 인증을 마친 후 [Google OTP 관리](http://localhost:3000/account/mfa)에서 **예비 기기 등록**을 누르고 다른 기기로 새 QR 코드를 스캔해 인증하세요.

#### 휴대폰을 분실했다면

- 예비 기기가 있다면 번호 입력 화면에서 **예비 기기**를 선택하고 그 기기에 표시된 번호를 입력합니다.
- 등록한 기기를 모두 사용할 수 없다면 Supabase 프로젝트 관리 담당자에게 복구를 요청합니다. 앱에서 직접 복구하는 기능은 아직 없습니다.
- 담당자는 별도 경로에서 본인과 대표 관리자 자격을 확인한 뒤 기존 세션을 종료하고, [Supabase의 관리자용 인증 수단 삭제 기능](https://supabase.com/docs/reference/javascript/auth-admin-deletefactor)으로 분실한 기기만 해제합니다. 본인이 다시 로그인해 Google OTP를 등록하고 관리 현황이 열리는지 확인합니다. 복구 일시와 조치 결과만 기록합니다.

### 앱의 인증 처리

1. **로그인과 가입**에 `@supabase/ssr`의 쿠키 기반 PKCE 흐름을 사용합니다. `signInWithOAuth`의 제공자는 `google`, 복귀 주소는 허용된 앱 콜백으로 지정합니다. 앱 콜백에서 `exchangeCodeForSession`으로 코드를 교환합니다. 사용자가 보낸 임의의 외부 주소로 이동하지 않습니다. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
2. **승인 확인** 시 서버에서 `getClaims()`로 로그인 정보를 검증하고 `my_membership`으로 현재 회원 상태를 확인합니다. 신청 전에는 이름과 이메일을 확인할 수 있고 승인 후에 업무 화면을 열 수 있습니다. 회원 관리는 2단계 인증을 마친 대표 관리자만 담당합니다. 고객 공유 링크는 계속 공개합니다. [Supabase 서버 인증 안내](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
3. **본인 재확인**은 같은 Google 계정으로 다시 로그인합니다. 기존 세션은 그대로 두고 별도 PKCE 검증값으로 임시 세션을 만듭니다. DB는 원래 회원과 새 세션의 사용자, 새 로그인 시점, 기존 세션의 유효성을 확인합니다. 임시 세션은 확인 직후 로그아웃합니다. 관리자 지정·해제, 이관 요청·수락과 본인 탈퇴는 원래 세션에서 10분 안에 최종 확인해야 합니다.
4. **이관 수락**을 요청받은 관리자는 내 계정에서 Google OTP를 먼저 등록·인증한 뒤 같은 Google 계정으로 본인 확인을 진행합니다. 수락을 최종 확인하면 새 대표로 바뀝니다. 기존 대표의 권한은 현재 로그인 중인 기기에서도 다시 검사합니다.
5. **로그인 관리**에서 현재 세션과 최근 로그인 내역을 최대 10건 확인할 수 있습니다. 종료된 세션의 로그인 기록은 최대 30일간 보관합니다. [다른 기기 로그아웃](https://supabase.com/docs/reference/javascript/auth-signout)은 현재 브라우저를 유지합니다.
6. **탈퇴와 회원 삭제**는 DB에서 개인정보와 접근 권한을 먼저 제거합니다. 비공개 사진과 이 서비스의 로그인 계정은 [Storage와 Auth 관리 API](https://supabase.com/docs/guides/auth/managing-user-data)로 정리합니다. 삭제가 실패하면 대기열에 남겨 [예약 작업](https://supabase.com/docs/guides/functions/schedule-functions)이 5분마다 재시도합니다. Google 계정 자체와 회사 견적·공유 링크는 유지됩니다.
7. **예약 작업 점검**은 Supabase의 Cron에서 `invoice-member-expiry`와 `invoice-member-cleanup`의 최근 실행 결과를 확인합니다. Edge Function `member-cleanup`은 DB가 발급한 일회용 호출권을 내부에서 확인하며 유효 시간은 2분입니다. 호출권과 사용자 정보를 로그에 남기지 않습니다. 이 함수는 게이트웨이의 JWT 확인을 끈 상태(`supabase/config.toml`의 `verify_jwt = false`)로 배포합니다. MCP나 화면에서 다시 배포할 때도 꺼 두어야 하며, 켜지면 예약 호출이 401로 실패합니다. 다른 시험 환경에서 마이그레이션을 재현할 경우 `private.dispatch_cleanup`의 호출 주소를 해당 환경으로 맞춰야 합니다.

## 5. 실제 연동 후 점검 · Task 024

2026-12-24에 사용자가 실제 Google 로그인과 대표 관리자의 Google OTP 등록을 확인했습니다. 이후 검사는 [Task 024 기록](../tasks/024-integration-check.md)처럼 격리된 가상 계정과 연결 프로젝트의 SQL 검사로 나눴습니다. Google 로그인에는 [Supabase Auth의 기본 요청 제한](https://supabase.com/docs/guides/auth/rate-limits)을 유지합니다. 운영 환경의 IP별 제한과 접속 기록 노출 여부는 배포 환경을 정할 때 다시 확인합니다.

- [x] 실제 최초 신청과 승인 후 로그인을 확인했습니다. 가상 계정으로 승인 대기 중 업무 화면 차단, 승인 후 재로그인과 동일 회원 유지를 확인했습니다.
- [x] 이메일 가입, 인증 안내와 비밀번호 주소를 직접 입력해도 열리지 않습니다.
- [x] 격리 환경에서 Google 동의 취소와 만료 오류 응답, 재확인 없는 요청과 다른 계정을 선택한 재확인 실패를 확인했습니다.
- [ ] 별도 Google 시험 계정이 준비되면 이관과 탈퇴, 예비 기기 사용 및 분실 복구를 실제로 확인합니다. 현재 대표 관리자의 권한과 인증 기기는 유지합니다.
- [x] 격리 환경에서 일반 회원의 관리자 화면과 데이터 조회를 차단하고, 거절·이용 중지 상태의 업무 접근을 제한하는지 확인했습니다.

- `redirect_uri_mismatch`가 발생하면 Google 웹 클라이언트와 Supabase 제공자 콜백을 비교합니다. 앱의 엉뚱한 첫 화면으로 돌아오면 Site URL, Redirect URLs와 `redirectTo`를 비교합니다.

## 6. 나중에 추가할 때

이메일·카카오 가입과 메일 발송은 [ROADMAP](ROADMAP.md) 결정 18번에서 정합니다. 2026-12-23에 공식 문서에서 확인한 내용이며, 추가하기 전에 다시 확인합니다.

- **메일 발송**: 기본 메일은 조직 팀원에게만 시간당 2통까지 보냅니다. 무료 요금제에서는 전용 SMTP를 연결해야 메일 문구를 바꿀 수 있습니다. 발신 도메인과 메일 서비스(Resend 후보)를 먼저 정합니다. [전용 SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- **이메일 가입**: `@supabase/ssr`에서는 메일 링크에 `token_hash`를 담고 서버에서 `verifyOtp`로 확인합니다. 인증을 마치기 전에는 신청과 업무 접근을 막습니다. [이메일 로그인](https://supabase.com/docs/guides/auth/passwords)
- **계정 연결**: 인증 이메일이 같으면 Supabase가 자동으로 연결합니다. 다른 이메일은 **Manual Linking**(베타)을 켜고, 기존 계정에서 본인을 다시 확인한 뒤 `linkIdentity()`를 사용합니다. `identity_already_exists`는 이미 다른 계정에 연결된 경우이며 계정을 합치지 않습니다. 로그인 수단이 둘 이상일 때만 `unlinkIdentity()`를 호출합니다. [계정 연결](https://supabase.com/docs/guides/auth/auth-identity-linking)
- **카카오**: 카카오 앱의 REST API 키와 Client Secret이 필요합니다. 이메일을 받으려면 비즈 앱으로 전환해야 합니다. [카카오 로그인](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)
- **알림 메일**: 회원 처리 이력과 함께 알림 요청을 기록하고 이벤트·수신자별로 중복 발송을 막습니다. 전송에 실패하면 메일만 재시도합니다.
