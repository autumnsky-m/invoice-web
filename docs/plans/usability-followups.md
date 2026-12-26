# 사용성 검토의 남은 문제 수정

## Context

2026-12-26 사용성 검토(`docs/reviews/usability-2026-12-26.md`)에서 배포 전 필수 5건은 고쳤고, 나머지는 실제 문제인데 남아 있었습니다. 이번에 권장 항목과 낮은 8건을 모두 고칩니다.

### 결정

| 항목 | 결정 |
| --- | --- |
| 발행 확인 창 (M3) | 넣지 않음. [고객 화면 보기] 버튼만 추가 |
| 행사 개요 [저장] (M2) | [적용]으로 변경 |
| 낮은 문제 L1~L8 | 함께 수정 |
| 빈 견적 (L7) | 손대지 않은 빈 견적을 다시 열되, 열려 있거나 이 브라우저에 입력이 남은 것은 제외 |
| 화면 확인 | 실제 DB에 임시 계정 2개. 공급자 글자 칸은 원래 값을 적어 두고 바꿨다가 복구 |
| 표시 이름 길이 (L6) | 30자 (Claude의 제안) |

M7(휴지통으로 옮긴 견적 저장)은 지난 수정의 안내 배너로 해결되어 확인만 합니다.

## DB 마이그레이션

대상은 `invoice-web`(ref `ccfgvervzljbqtsueyjq`)뿐입니다. 적용 전에 사용자에게 확인합니다. 기존 데이터는 바꾸지 않고, 기존 함수 `create_quote`·`set_quote_alias`는 그대로 둡니다.

1. `profiles` 이름 30자 제약 (`display_name`, `signup_name`)
2. `change_quote_alias(id, alias, expected)`: 별칭이 `expected`와 다르면 저장하지 않고 현재 별칭을 반환
3. `open_new_quote(exclude uuid[])`: 내가 만든 `revision=1`·작성 중·내용 없음·`copied_title` 없음·75초 안 열람 기록 없음·`exclude`에 없는 견적이 있으면 작성일과 생성 시각을 지금으로 바꿔 반환(수정 시각은 복구본의 기준이라 유지), 없으면 `private.new_quote(null)`

순서: 되돌리는 트랜잭션에서 시험(`supabase/tests/`) → 사용자 확인 → `apply_migration` → 파일명 맞춤 → `get_advisors` → `database.types.ts`.

## 수정 내용

| 항목 | 방법 | 주요 파일 |
| --- | --- | --- |
| M2 | 버튼과 `aria-label`을 "적용"으로 | `overview-card.tsx` |
| M3 | 발행한 견적에 새 탭 링크 [고객 화면 보기]. 충돌 상태에서는 숨김 | `editor-header.tsx` |
| M8 | 충돌하면 최신 공급자를 불러와 `reset(latest, { keepDirtyValues: true })`와 버전 갱신. 직접 고친 칸은 유지, 겹친 칸·이미지는 이름을 알림 | `use-supplier-form.ts`, `actions.ts`, `lib/quote/supplier-merge.ts`, `supplier-card.tsx`, `supplier-form.tsx` |
| L9 | `formatDate(koreaDate(new Date(...)))` | `admin-overview.tsx` |
| L10 | `verify_jwt = false` 설정 추가와 재배포 주의 기록 | `supabase/config.toml`, `docs/GOOGLE_AUTH_SETUP.md` |
| L1 | 탭 닫기·새로고침은 `beforeunload`, 메뉴 이동은 `Link`의 `onNavigate`, [새 견적]·[복제]도 확인. 로그아웃 때 해제 | `hooks/use-unsaved-guard.ts`, `quote-editor.tsx`, `use-supplier-form.ts`, `app-sidebar.tsx`, `quote-preview-provider.tsx` |
| L2 | `change_quote_alias` 사용, 성공 알림, 충돌하면 상대 값 표시 | `use-quote-alias.ts`, `quote-row-menu.tsx`, `store.ts`, `actions.ts` |
| L3 | 화면 복귀 때와 보이는 동안 60초마다 `router.refresh()` | `hooks/use-refresh-on-return.ts`, `quote-list.tsx` |
| L4 | `useLinkStatus` 진행 표시 | `common/link-pending.tsx`, `app-sidebar.tsx`, `quote-list-columns.tsx` |
| L5 | PC에서 Enter는 같은 열의 다음 행, Shift+Enter는 줄바꿈. 한글 조합 중 제외 | `items-table.tsx`, `item-row.tsx` |
| L6 | zod `max(30)`, `maxLength` | `validations/auth.ts`, `profile-dialog.tsx`, `google-application.tsx` |
| L7 | `createQuoteAction(exclude)` → `open_new_quote`. `exclude`는 이 브라우저의 복구본 ID | `use-quote-draft.ts`, `quote-preview-provider.tsx`, `actions.ts`, `store.ts` |
| L8 | `scope: "local"`은 요청 전에 이 기기 세션을 지우므로 폐기 요청 오류여도 로그아웃 성공 처리 | `lib/auth/actions.ts` |
| 리뷰 S2 | Google 로그인·재확인 버튼의 연결 끊김 알림 | `google-button.tsx`, `role-dialog.tsx` |

문서: `docs/PRD.md`, `docs/ROADMAP.md`(Task 024-2), 검토 보고서, `CLAUDE.md`.

## 알고 진행할 제한

- 브라우저 뒤로 가기에는 이탈 확인이 뜨지 않습니다(입력은 자동 보관).
- 휴대폰·태블릿(터치가 기본인 기기)에서는 Enter가 지금처럼 줄바꿈입니다.
- 두 탭에서 같은 순간에 [새 견적]을 누르면 같은 빈 견적이 열릴 수 있습니다(저장 충돌 안내로 입력 유지).
- 지난 작업이 커밋 전이라 이번 변경과 섞입니다.

## 검증

1. 단위 시험: 공급자 겹침 판정, 새 견적 `exclude`, 별칭 충돌, 이름 30자, 로그아웃 오류 처리
2. `typecheck` → `lint` → `format:check` → `test:run` → `build` → `code-reviewer`
3. 프로덕션 빌드를 Playwright와 임시 계정 2개로: M2·M3·M7·M8, L1~L7, S2, 375px, 지난번에 확인 못 한 두 경우(복구 안내를 둔 채 새 견적 저장, 공급자 입력 중 배너)
4. 브라우저로 확인 못 하는 것: L9(대표 관리자 2단계 인증 필요), L8 서버 오류 경로, 실제 Google 로그인·휴대폰
5. 시험 계정·자료 삭제, 공급자 값 복구, 수 비교. `linktree.ai`는 건드리지 않습니다.
