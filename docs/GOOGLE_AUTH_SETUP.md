# Google 로그인과 계정 연결 설정

이 문서는 Supabase 연동 단계(Task 020~024)에서 사용합니다. 지금은 [가입과 회원 관리 화면](../tasks/007-membership.md)만 확인할 수 있습니다. Google에 요청을 보내지 않으며 아래 콜백 경로도 아직 동작하지 않습니다. 실제 비밀번호나 키로 미리보기를 시험하지 마세요.

## 1. 인증 후 돌아올 주소 정하기

Google 인증이 끝나면 **Google → Supabase Auth → 견적 앱** 순서로 돌아옵니다. 두 서비스에 등록할 주소가 다릅니다. 호스팅된 Supabase 프로젝트와 로컬 Next.js 앱을 사용하는 경우를 예로 듭니다.

| 등록 위치 | 넣을 값 | 용도 |
| --- | --- | --- |
| Google 웹 클라이언트의 승인된 JavaScript 원본 | `http://localhost:3000` | 앱의 원본 주소만 등록합니다. 경로를 붙이지 않습니다. |
| Google 웹 클라이언트의 승인된 리디렉션 URI | `https://<project-ref>.supabase.co/auth/v1/callback` | Google이 Supabase로 응답합니다. 대시보드 Google 제공자 화면의 실제 콜백 주소를 복사합니다. |
| Supabase Auth의 Site URL | 개발 프로젝트는 `http://localhost:3000`, 운영은 확정된 HTTPS 원본 | 기본 복귀 주소입니다. 인증 메일에도 사용합니다. |
| Supabase Auth의 Redirect URLs | `http://localhost:3000/auth/callback` | Supabase가 앱으로 보냅니다. 앱의 OAuth `redirectTo`와 맞춥니다. |

이 저장소의 로컬 검토 서버를 그대로 쓴다면 앱 원본은 `http://127.0.0.1:3211`, 앱 복귀 주소는 `http://127.0.0.1:3211/auth/callback`입니다. 호스트나 포트가 다르면 별도 등록하고, 시작과 복귀에 같은 원본을 사용하세요. 호스팅 프로젝트의 Google 리디렉션 URI는 앱 포트에 따라 바뀌지 않습니다.

Google은 요청한 리디렉션 URI가 등록값과 정확히 일치해야 합니다. 운영 환경에서는 Supabase에도 허용할 전체 경로를 개별 등록하고 개발 주소와 광범위한 와일드카드를 제외합니다. [Google 웹 서버 OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Supabase Google 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Supabase 복귀 주소](https://supabase.com/docs/guides/auth/redirect-urls)

## 2. Google Auth Platform 설정 · Task 020

1. [Google Cloud 콘솔](https://console.cloud.google.com/auth/overview)에서 해당 환경의 프로젝트를 선택합니다. 개발과 운영의 클라이언트와 비밀값을 분리합니다.
2. **브랜딩**에서 서비스 이름, 지원 이메일, 담당자 연락처를 채웁니다. 운영 공개 전에는 실제 홈페이지와 개인정보처리방침, 필요한 도메인 확인과 검증 절차를 완료합니다. 버튼은 [Google 브랜드 지침](https://developers.google.com/identity/branding-guidelines)에 맞춥니다. 현재 `public/google-signin.png`는 [Google 제공 파일](https://developers.google.com/static/identity/images/signin-assets.zip)의 웹용 밝은 아이콘입니다.
3. **대상**은 회사 도메인 밖에서도 신청할 수 있도록 외부로 설정합니다. 테스트 상태에서는 검증할 Google 계정을 테스트 사용자로 등록합니다. Google 테스트 사용자 등록과 앱 관리자의 가입 승인은 별개입니다. [동의 화면 구성](https://developers.google.com/workspace/guides/configure-oauth-consent) · [Google OAuth 정책](https://developers.google.com/identity/protocols/oauth2/policies)
4. **데이터 액세스**에서 신원 확인용 `openid`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile`을 확인합니다. Drive나 Gmail 접근 권한은 요청하지 않습니다. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [Supabase 권장 범위](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
5. **클라이언트 → 클라이언트 만들기 → 웹 애플리케이션**을 선택하고 위 표의 원본과 Google 리디렉션 URI를 등록합니다. 발급된 클라이언트 ID와 보안 비밀번호는 Supabase의 Google 제공자 설정에 입력합니다. 비밀값을 저장소, 브라우저, 채팅, 캡처 또는 로그에 남기지 않습니다.

## 3. Supabase 프로젝트 설정 · Task 020~021

- Authentication에서 새 사용자 가입, 이메일·비밀번호 로그인 및 이메일 인증을 켭니다. Google 제공자를 활성화하고 위에서 발급받은 ID와 비밀값을 저장합니다. URL Configuration에서 Site URL과 Redirect URLs를 채웁니다. 재설정·이메일 확인용 경로가 정해지면 동일하게 허용 목록과 메일 템플릿을 맞춥니다. [이메일 로그인](https://supabase.com/docs/guides/auth/passwords)
- 인증 이메일이 같은 경우에는 Supabase의 자동 연결을 사용합니다. 다른 이메일도 직접 연결할 수 있도록 **Manual Linking**을 켭니다. 공식 문서상 수동 연결은 베타이므로 실제 연결 시 프로젝트 설정과 SDK 동작을 다시 확인합니다. [Supabase 계정 연결](https://supabase.com/docs/guides/auth/auth-identity-linking)
- 앱에는 프로젝트 URL과 게시용 키를 설정합니다. 이 방식에서는 Google 클라이언트 비밀값을 Next.js에 넣지 않습니다. 인증 클라이언트에 RLS를 우회하는 Supabase 서버 비밀 키를 쓰지 않습니다. [Supabase Next.js 서버 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- 처음에는 본인 확인을 마친 회원 한 명의 고유 ID를 확인한 뒤 대표 관리자(`owner`)로 직접 지정합니다. 이후 관리자 지정과 이관은 회원 관리에서 처리합니다. 회원 역할과 승인 상태는 서버에서 관리하는 `profiles`를 기준으로 확인합니다. 사용자가 바꿀 수 있는 프로필 메타데이터나 이메일 문자열로 권한을 부여하지 않습니다. 업무 테이블과 관리자 작업에도 [RLS 정책](https://supabase.com/docs/guides/database/postgres/row-level-security)을 적용합니다.
- 인증·재설정 메일에는 [전용 SMTP](https://supabase.com/docs/guides/auth/auth-smtp)를 사용합니다. 발신 도메인과 메일 서비스(Resend 후보)를 확정한 뒤 관리자에게 신규 신청을, 신청자에게 승인·거절 결과를 알립니다. 회원 처리 이력과 함께 알림 요청을 기록하고 이벤트·수신자별로 중복 발송을 막습니다. 전송 실패 시 메일만 재시도합니다.

## 4. 앱에 연결하기 · Task 022~023

1. **로그인과 가입**에 `@supabase/ssr`의 쿠키 기반 PKCE 흐름을 사용합니다. `signInWithOAuth`의 제공자는 `google`, 복귀 주소는 허용된 앱 콜백으로 지정합니다. 앱 콜백에서 `exchangeCodeForSession`으로 코드를 교환합니다. 사용자가 보낸 임의의 외부 주소로 이동하지 않습니다. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
2. **승인 확인** 시 서버에서 `getUser()` 등으로 인증 정보를 검증하고 회원 ID로 최신 상태를 조회합니다. 첫 신청자에게는 인증 이메일을 보여 주고 이름을 확인받습니다. 신청은 한 번만 기록하고 승인 전에는 본인 상태만 볼 수 있게 합니다. 승인 회원과 관리자는 회사 전체 견적과 공급자 정보를 관리하고, 회원 관리는 관리자만 할 수 있습니다. 고객 공유 링크는 계속 공개합니다.
3. **다른 이메일의 Google 계정 연결**은 기존 회원으로 로그인한 후 내 계정에서 시작합니다. 기존 계정의 본인을 다시 확인하고 그 회원 ID에 연결 시도를 귀속합니다. 수동 연결에는 `linkIdentity({ provider: "google" })`와 허용한 앱 복귀 주소를 사용합니다. 연동 전후 인증 사용자 ID가 같은지 확인합니다. SDK의 로그인 상태만으로 재인증이 강제된다고 가정하지 말고 직접 API 요청까지 검증합니다. [Google 계정 직접 연결](https://supabase.com/docs/guides/auth/auth-identity-linking)
4. **연결 취소·충돌** 시 기존 회원 ID·권한·승인·작성 기록을 보존합니다. `identity_already_exists`는 이미 다른 계정에 연결된 경우입니다. 기존 회원끼리 합치거나 로그인 수단을 이전하지 않습니다. [인증 오류 코드](https://supabase.com/docs/guides/auth/debugging/error-codes)
5. **연결 해제** 전에 `getUserIdentities()`로 다시 조회합니다. 연결된 인증 수단이 둘 이상이고 실제로 다시 로그인할 수 있는 다른 수단이 남을 때만 대상 Google 항목에 `unlinkIdentity()`를 호출합니다. [연결 해제 조건](https://supabase.com/docs/guides/auth/auth-identity-linking)

## 5. 실제 연동 후 점검 · Task 024

- [ ] 이메일 인증 전에는 신청과 업무 접근이 차단되고, 인증 후 이름과 이메일이 관리자에게 한 번만 표시됩니다. Google 최초 가입도 같은 승인을 거칩니다.
- [ ] 동일한 인증 이메일로 두 방식 모두 로그인해도 회원 ID와 신청 수가 같습니다. 다른 이메일은 기존 계정 재인증과 Google 인증을 모두 거친 경우에만 같은 회원으로 연결됩니다.
- [ ] 연결 취소, 다른 회원과의 충돌, 만료된 콜백, 유일한 로그인 수단 해제, 재인증 없는 직접 요청을 시험합니다. 실패 시 기존 회원과 견적은 유지됩니다.
- [ ] 일반 회원이 관리자 주소와 API를 직접 요청해도 회원 목록을 볼 수 없습니다. 거절·이용 중지된 회원은 기존 세션에서도 업무 데이터에 접근할 수 없습니다.
- [ ] 테스트 수신함에서 인증, 비밀번호 재설정, 신규 신청, 승인·거절 메일을 확인합니다. 중복 콜백과 발송 실패를 재현해 중복 알림을 확인합니다.
- [ ] `redirect_uri_mismatch`가 발생하면 Google 웹 클라이언트와 Supabase 제공자 콜백을 비교합니다. 앱의 엉뚱한 첫 화면으로 돌아오면 Site URL, Redirect URLs와 `redirectTo`를 비교합니다.
