# Google 로그인과 계정 연결 설정

이 문서는 Supabase 연동 단계(Task 020~024)에서 사용합니다. **MVP는 Google 로그인만 지원하고 메일을 보내지 않습니다**(2026-12-23 결정). 이메일 가입, 비밀번호, 다른 이메일 연결과 메일 발송은 [나중에 추가할 때](#6-나중에-추가할-때)에 모았습니다. 앱의 콜백 경로는 Task 022-1에서 만들므로 그 전에는 로그인을 시험할 수 없습니다.

## 1. 인증 후 돌아올 주소 정하기

Google 인증이 끝나면 **Google → Supabase Auth → 견적 앱** 순서로 돌아옵니다. 두 서비스에 등록할 주소가 다릅니다. 호스팅된 Supabase 프로젝트와 로컬 Next.js 앱을 사용하는 경우를 예로 듭니다.

| 등록 위치 | 넣을 값 | 용도 |
| --- | --- | --- |
| Google 웹 클라이언트의 승인된 JavaScript 원본 | `http://localhost:3000` | 앱의 원본 주소만 등록합니다. 경로를 붙이지 않습니다. |
| Google 웹 클라이언트의 승인된 리디렉션 URI | `https://ccfgvervzljbqtsueyjq.supabase.co/auth/v1/callback` | Google이 Supabase로 응답합니다. 대시보드 Google 제공자 화면의 콜백 주소와 같은지 확인합니다. |
| Supabase Auth의 Site URL | 개발 중에는 `http://localhost:3000`, 배포할 때 확정된 HTTPS 원본으로 변경 | 기본 복귀 주소입니다. |
| Supabase Auth의 Redirect URLs | `http://localhost:3000/auth/callback` | Supabase가 앱으로 보냅니다. 앱의 OAuth `redirectTo`와 맞춥니다. |

이 저장소의 로컬 검토 서버를 그대로 쓴다면 앱 원본은 `http://127.0.0.1:3211`, 앱 복귀 주소는 `http://127.0.0.1:3211/auth/callback`입니다. 호스트나 포트가 다르면 별도 등록하고, 시작과 복귀에 같은 원본을 사용하세요. 호스팅 프로젝트의 Google 리디렉션 URI는 앱 포트에 따라 바뀌지 않습니다.

Google은 요청한 리디렉션 URI가 등록값과 정확히 일치해야 합니다. 운영 환경에서는 Supabase에도 허용할 전체 경로를 개별 등록하고 개발 주소와 광범위한 와일드카드를 제외합니다. [Google 웹 서버 OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Supabase Google 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Supabase 복귀 주소](https://supabase.com/docs/guides/auth/redirect-urls)

## 2. Google Auth Platform 설정 · Task 020

1. [Google Cloud 콘솔](https://console.cloud.google.com/auth/overview)에서 프로젝트를 선택하거나 새로 만듭니다. Supabase 프로젝트를 하나만 쓰므로 클라이언트도 하나만 만듭니다.
2. **브랜딩**에서 서비스 이름, 지원 이메일, 담당자 연락처를 채웁니다. 운영 공개 전에는 실제 홈페이지와 개인정보처리방침, 필요한 도메인 확인과 검증 절차를 완료합니다. 버튼은 [Google 브랜드 지침](https://developers.google.com/identity/branding-guidelines)에 맞춥니다. 현재 `public/google-signin.png`는 [Google 제공 파일](https://developers.google.com/static/identity/images/signin-assets.zip)의 웹용 밝은 아이콘입니다.
3. **대상**은 회사 도메인 밖에서도 신청할 수 있도록 외부로 설정합니다. 테스트 상태에서는 검증할 Google 계정을 테스트 사용자로 등록합니다. Google 테스트 사용자 등록과 앱 관리자의 가입 승인은 별개입니다. [동의 화면 구성](https://developers.google.com/workspace/guides/configure-oauth-consent) · [Google OAuth 정책](https://developers.google.com/identity/protocols/oauth2/policies)
4. **데이터 액세스**에서 신원 확인용 `openid`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile`을 확인합니다. Drive나 Gmail 접근 권한은 요청하지 않습니다. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [Supabase 권장 범위](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
5. **클라이언트 → 클라이언트 만들기 → 웹 애플리케이션**을 선택하고 위 표의 원본과 Google 리디렉션 URI를 등록합니다. 발급된 클라이언트 ID와 보안 비밀번호는 Supabase의 Google 제공자 설정에 입력합니다. 비밀값을 저장소, 브라우저, 채팅, 캡처 또는 로그에 남기지 않습니다.

## 3. Supabase 프로젝트 설정 · Task 020~021

- Authentication에서 새 사용자 가입을 켜고 Google 제공자에 위에서 발급받은 ID와 비밀값을 저장합니다. URL Configuration에서 Site URL과 Redirect URLs를 채웁니다. 익명 로그인은 끕니다. 이메일 로그인은 자동 시험 계정용으로 개발 중에만 켜 두고 **Confirm email**을 켠 상태로 유지합니다. 화면에는 이메일 로그인이 나오지 않으며 Task 025에서 끕니다.
- 대표 관리자의 2단계 인증을 위해 Multi-Factor의 인증 앱(TOTP)이 켜져 있는지 확인합니다. [Supabase 인증 앱](https://supabase.com/docs/guides/auth/auth-mfa/totp)
- 앱에는 프로젝트 URL과 게시용 키를 설정합니다. 이 방식에서는 Google 클라이언트 비밀값을 Next.js에 넣지 않습니다. 인증 클라이언트에 RLS를 우회하는 Supabase 서버 비밀 키를 쓰지 않습니다. [Supabase Next.js 서버 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- 처음에는 본인 확인을 마친 회원 한 명의 고유 ID를 확인한 뒤 대표 관리자(`owner`)로 직접 지정합니다. 이후 관리자 지정과 이관은 회원 관리에서 처리합니다. 회원 역할과 승인 상태는 서버에서 관리하는 `profiles`를 기준으로 확인합니다. 사용자가 바꿀 수 있는 프로필 메타데이터나 이메일 문자열로 권한을 부여하지 않습니다. 업무 테이블과 관리자 작업에도 [RLS 정책](https://supabase.com/docs/guides/database/postgres/row-level-security)을 적용합니다.

## 4. 앱에 연결하기 · Task 022~023

1. **로그인과 가입**에 `@supabase/ssr`의 쿠키 기반 PKCE 흐름을 사용합니다. `signInWithOAuth`의 제공자는 `google`, 복귀 주소는 허용된 앱 콜백으로 지정합니다. 앱 콜백에서 `exchangeCodeForSession`으로 코드를 교환합니다. 사용자가 보낸 임의의 외부 주소로 이동하지 않습니다. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
2. **승인 확인** 시 서버에서 `getUser()` 등으로 인증 정보를 검증하고 회원 ID로 최신 상태를 조회합니다. 첫 신청자에게는 인증 이메일을 보여 주고 이름을 확인받습니다. 신청은 한 번만 기록하고 승인 전에는 본인 상태만 볼 수 있게 합니다. 승인 회원과 관리자는 회사 전체 견적과 공급자 정보를 관리하고, 회원 관리는 관리자만 할 수 있습니다. 고객 공유 링크는 계속 공개합니다.
3. **중요한 작업의 본인 재확인**은 같은 Google 계정으로 다시 로그인하는 방식입니다. 서버에서 로그인 전후의 인증 사용자 ID가 같고 10분 이내에 로그인했는지 확인합니다.

## 5. 실제 연동 후 점검 · Task 024

- [ ] Google로 처음 로그인하면 이름 확인 후 한 번만 신청되고, 승인 전에는 업무 화면과 데이터에 접근할 수 없습니다. 다시 로그인해도 회원 ID와 신청 수가 같습니다.
- [ ] 이메일 가입, 인증 안내와 비밀번호 주소를 직접 입력해도 열리지 않습니다.
- [ ] Google 동의 취소, 만료된 콜백, 재확인 없는 직접 요청, 재확인 때 다른 Google 계정 선택을 시험합니다. 실패 시 기존 회원과 견적은 유지됩니다.
- [ ] 일반 회원이 관리자 주소와 API를 직접 요청해도 회원 목록을 볼 수 없습니다. 거절·이용 중지된 회원은 기존 세션에서도 업무 데이터에 접근할 수 없습니다.
- [ ] `redirect_uri_mismatch`가 발생하면 Google 웹 클라이언트와 Supabase 제공자 콜백을 비교합니다. 앱의 엉뚱한 첫 화면으로 돌아오면 Site URL, Redirect URLs와 `redirectTo`를 비교합니다.

## 6. 나중에 추가할 때

이메일·카카오 가입과 메일 발송은 [ROADMAP](ROADMAP.md) 결정 18번에서 정합니다. 2026-12-23에 공식 문서에서 확인한 내용이며, 추가하기 전에 다시 확인합니다.

- **메일 발송**: 기본 메일은 조직 팀원에게만 시간당 2통까지 보냅니다. 무료 요금제에서는 전용 SMTP를 연결해야 메일 문구를 바꿀 수 있습니다. 발신 도메인과 메일 서비스(Resend 후보)를 먼저 정합니다. [전용 SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- **이메일 가입**: `@supabase/ssr`에서는 메일 링크에 `token_hash`를 담고 서버에서 `verifyOtp`로 확인합니다. 인증을 마치기 전에는 신청과 업무 접근을 막습니다. [이메일 로그인](https://supabase.com/docs/guides/auth/passwords)
- **계정 연결**: 인증 이메일이 같으면 Supabase가 자동으로 연결합니다. 다른 이메일은 **Manual Linking**(베타)을 켜고, 기존 계정에서 본인을 다시 확인한 뒤 `linkIdentity()`를 사용합니다. `identity_already_exists`는 이미 다른 계정에 연결된 경우이며 계정을 합치지 않습니다. 로그인 수단이 둘 이상일 때만 `unlinkIdentity()`를 호출합니다. [계정 연결](https://supabase.com/docs/guides/auth/auth-identity-linking)
- **카카오**: 카카오 앱의 REST API 키와 Client Secret이 필요합니다. 이메일을 받으려면 비즈 앱으로 전환해야 합니다. [카카오 로그인](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)
- **알림 메일**: 회원 처리 이력과 함께 알림 요청을 기록하고 이벤트·수신자별로 중복 발송을 막습니다. 전송에 실패하면 메일만 재시도합니다.
