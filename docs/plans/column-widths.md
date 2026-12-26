# 품목 표의 열 너비를 끌어서 조정하기 (Task 024-3)

## Context

견적 작성 화면의 품목 표는 열 너비가 코드에 고정되어 있습니다. 내용에 따라 엑셀처럼 열 경계선을 끌어 조정하고, 그 너비를 고객 화면과 PDF에도 반영합니다.

### 정한 내용

| 항목 | 결정 |
| --- | --- |
| 적용 범위 | 작성 화면, 고객 화면, PDF (Excel은 그대로) |
| 끄는 방식 | '내역' 칸이 남는 폭을 흡수. 표는 화면 안에 유지 |
| 저장 단위 | 견적 1건 (모든 안이 같은 너비) `[가정]` |
| 저장 시점 | 본문과 같이 임시저장·발행 때 저장. 발행 중에는 잠김 |
| 되돌리기 | [열 너비 초기화] 버튼. 각 화면의 지금 기본값으로 돌아감. 실행 취소 기록에는 넣지 않음 |
| 휴대폰 | 카드형이라 끌기 없음 |

## 설계

### 너비 값
- 대상은 고객 화면·PDF와 공통인 7열. 그중 `항목·수량·일수·단가·금액·비고`만 저장하고 `내역`은 나머지로 계산합니다.
- 단위는 7열 폭의 1/1000. 형식은 `columnWidths: {name, quantity, days, unitPrice, amount, note} | null` (`null`은 기본값).
- 금액이 두 줄로 쪼개지지 않게 최소값을 둡니다: 항목 70, 수량 50, 일수 50, 단가 120, 금액 130, 비고 70, 내역 200.
- 화면에서 정한 **비율**을 고객 화면과 PDF에 적용합니다. 화면 크기와 A4가 달라 px 값은 같지 않습니다.

### 끌기
- 손잡이 6개: `항목`은 오른쪽 선, `수량`~`비고`는 왼쪽 선. 선은 커서를 따라가고 해당 열과 `내역`만 폭이 바뀝니다.
- 끄는 동안은 미리보기만 하고, 놓을 때 폼 값에 반영합니다(`shouldDirty`). Esc는 취소.
- 처음 끌 때는 지금 화면의 폭을 읽어 비율로 바꿉니다(최소값보다 좁은 열은 최소값까지 넓어짐).
- 손잡이는 `role="separator"`, 좌우 방향키로 1%씩 조정합니다. `touch-action: none`.
- 폭 측정은 usehooks-ts `useResizeObserver`를 씁니다. 표가 있을 때만 마운트되는 `ItemColumns` 안에서 호출합니다.
- TanStack Table은 이 표를 렌더링하지 않으므로 쓰지 않습니다.

## 바꿀 파일

| 영역 | 파일 | 내용 |
| --- | --- | --- |
| 공통 규칙 | `src/lib/quote/item-columns.ts` | 최소값, 너비 계산(`resolveItemColumns`), 끌기 계산(순수 함수) |
| 검증·타입 | `src/lib/validations/quote.ts`, `src/lib/quote/types.ts`, `src/lib/quote-store/customer.ts`, `src/lib/supabase/database.types.ts` | `columnWidths` 추가. 없으면 `null`이라 기존 자동 보관본도 읽힘 |
| 작성 화면 | `src/components/sections/quote-editor/items-table.tsx`, 새 `column-resize-handle.tsx` | 손잡이, `<col>` 너비, 초기화 버튼 |
| 고객 화면 | `customer-quote/customer-quote.tsx`, `quote-items.tsx` | `resolveItemColumns` 결과 사용 |
| PDF | `src/lib/quote-pdf/item-table.tsx`, `document.tsx` | 견적별 너비 전달, 소계 폭도 같은 값으로 계산 |
| DB | 새 마이그레이션 `quote_column_widths`, `supabase/tests/026_column_widths.sql` | 아래 |

저장소(`store.ts`)와 서버 액션은 본문을 스키마대로 넘기므로 바꾸지 않습니다.

### 마이그레이션
- `public.quotes.column_widths jsonb` 추가, 형식·최소값 검사 제약.
- 열 단위 권한이므로 `grant select(column_widths) ... to authenticated`가 필요합니다.
- 함수 갱신(`create or replace`): `private.write_quote`(키가 없으면 기존 값 유지), `private.new_quote`(복제 때 복사), `public.editor_quote`, `private.customer_quote`.
- `editor_quote`는 값이 있을 때만 키를 넣습니다(`copiedTitle`과 같은 방식). 아직 병합 전인 이전 코드가 기존 견적을 계속 읽을 수 있습니다.
- 발행본 잠금은 기존 `guard_quote` 트리거가 새 열에도 적용됩니다.

**이 계획을 승인하시면** 롤백 시험을 통과한 뒤 `invoice-web` 프로젝트에 마이그레이션을 적용합니다. 다른 프로젝트는 건드리지 않습니다.

## 순서

1. `feat/usability-followups` 위에서 `feat/column-widths` 브랜치를 만듭니다. 이 계획은 `docs/plans/column-widths.md`로 옮기고, 덮어쓴 3단계 계획 파일은 `git checkout`으로 되돌립니다.
2. PRD에 규칙을 추가하고 ROADMAP에 Task 024-3을 등록합니다.
3. 공통 규칙·스키마와 단위 테스트.
4. 마이그레이션 롤백 시험 → 적용 → 파일명 맞춤 → `get_advisors`.
5. 작성 화면 → 고객 화면 → PDF.
6. 검증, `code-reviewer`, 수정, ROADMAP 완료 표시. 커밋은 요청하실 때 합니다.

## 검증

- `typecheck` → `lint` → `format:check` → `test:run` → `build`.
- 단위 테스트: 끌기 계산(최소값·내역 흡수), 스키마, 옛 자동 보관본, 고객 표의 사용자 너비와 기본 너비.
- SQL 시험: 저장·복제·새 견적으로 저장에서 값 유지, 발행본 잠금, 고객 조회 포함, 잘못된 값 거절.
- Playwright(지난번처럼 임시 계정과 가짜 Google identity, 끝나면 시험 자료·계정·문서번호 순번 삭제):
  - 6개 손잡이 끌기와 방향키, 최소값에서 멈춤, 초기화, Esc 취소
  - 저장 후 새로 열기, 복제, 안 탭 전환, 발행 후 손잡이 없음
  - 고객 화면(768px, 1200px)과 PDF에서 비율 반영과 금액 줄바꿈 없음
  - 375px 작성·고객 화면이 그대로인지
- `npm run test:db`는 별도 시험 프로젝트가 필요해 실행하지 않습니다.

## 확인하며 바꾼 점 (2026-12-26)

- 작성 화면: 비율 최소값만으로는 1억 원대 금액이 두 줄로 나뉘어, 단가·금액에 104px·120px(기본 너비의 가장 좁은 값) 하한을 더했습니다.
- 고객 화면: 768px에서 최소 폭의 금액이 두 줄로 나뉘어, 표 자리가 58rem보다 좁으면 단가·금액은 기본 너비(15%·16%) 이상으로 보입니다. 나머지 열은 저장한 비율 그대로이고 내역이 그만큼 좁아집니다.
- 머리글의 경계선 색을 사용자 요청에 따라 연하게 했습니다.
- 코드 검토: 좁은 화면에서 금액 하한을 더하면 내역이 최소값보다 좁아져 저장이 실패할 수 있어, 모자란 폭을 다른 열에서 돌려받게 했습니다. 태블릿용 손잡이 폭, 머리글의 읽기 이름, 고객 화면의 수량·일수 줄바꿈 방지도 더했습니다.
