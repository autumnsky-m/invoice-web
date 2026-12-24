# AI 연결 방식 메모 (Task 027용)

2026-12-23에 확인한 내용입니다. AI 단계(Task 027)에서 다시 확인하고 결정합니다.

- 원하는 방식: [Open Design](https://github.com/nexu-io/open-design/blob/main/QUICKSTART.md)처럼 `Local CLI`(본인 구독, PC의 도우미 프로그램이 AI 도구를 실행, PC 전용) 또는 `BYOK`(본인 API 키, 우리 서버 경유)를 선택. 서비스 쪽은 AI 요금을 내지 않음.
- Claude: 앱이 claude.ai 로그인을 받거나 토큰을 보관·중계할 수 없음([정책](https://code.claude.com/docs/en/legal-and-compliance)). PC의 도우미가 `claude`를 실행하는 경우는 명시가 없음. `claude -p`는 [구독 한도에서 차감](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan).
- Codex: 서버에서 운영하는 서비스에 적용되는 조건은 확인하지 못함.
- Gemini CLI: 개인 구독은 2026-06-18부터 중단, [Antigravity CLI로 전환](https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/). 외부 앱의 실행 허용 여부는 미확인.
- Chrome: 공개 사이트가 PC의 프로그램에 접속하면 [권한 창](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)이 뜸.
- 도우미 보안: 사용자 PC 안에서만 접속, 우리 사이트의 요청만 허용, AI 도구의 파일·명령 실행 끄기.
- 지킬 것: 고객사명·담당자는 보내지 않음, 금액은 `src/lib/quote/calculate.ts`가 계산, 저장은 `src/lib/quote-store/`로만.
- 바꿀 문서: PRD "AI 자동화", ROADMAP Task 027~030과 결정 15번.
