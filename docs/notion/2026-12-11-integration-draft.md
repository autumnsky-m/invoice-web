# Notion 적용 초안 (참고용)

> 2026-12-11 분석에서 나온 참고 자료. "주문 목록을 읽기 전용으로 연동, 가짜 데이터로 로컬 시험"을 가정했다. 사용자는 PRD 작성 전이며 구현은 나중에 하기로 했다.

## 확인된 사실

- `@notionhq/client` 5.35.0(Node 22 이상, 현재 24.11.1). API `2025-09-03`·`2026-03-11`·`2026-12-01` 지원, 기본값은 `2025-09-03`
- `2026-12-01`은 `filter_properties`가 없으면 제목만 반환 ([버전별 변경](https://developers.notion.com/reference/changes-by-version))
- 조회는 `dataSources.query`(100건 단위). 연결당 분당 180회 제한
- 인증 없음: `login-form.tsx:37-42`는 비밀번호를 확인하지 않고, `proxy.ts`도 없다. `dashboard/page.tsx:31`이 주문 전체를 클라이언트로 전달

## 권장 방법

1. **Notion 준비(사용자)**: API 토큰 생성(Read content 권한만) → 데이터베이스 공유 → data source ID 복사 → `.env.local`에 저장
2. **설치**: `npm install @notionhq/client@5.35.0`
3. **연동 코드 추가**
   - `src/lib/notion/client.ts`: `server-only`, `notionVersion: "2026-12-01"`
   - `src/lib/notion/queries.ts`: `server-only`, 페이지네이션 전체 조회 + 60초 캐시
   - `src/lib/notion/mappers.ts` + `mappers.test.ts`: Notion 응답 → `Order` 변환. 테스트할 수 있게 `server-only`는 넣지 않는다
   - `src/lib/validations/order.ts`: zod 스키마. `Order` 타입·상태 이름표를 mock에서 옮긴다
4. **화면 교체**
   - `src/app/(dashboard)/dashboard/page.tsx`: `async`로 바꾸고 mock 대신 조회 함수 호출. 지표 카드는 mock 유지
   - `src/components/sections/dashboard/data-table.tsx`, `data-table-columns.tsx`: 타입 import 경로 변경
   - `.env.example`: `NOTION_API_KEY`, `NOTION_ORDERS_DATA_SOURCE_ID` 추가

재사용: `formatDate`(`src/lib/format.ts`), 기존 `OrdersDataTable`

## 주의점

- **실제 고객 데이터 사용·배포는 인증 연결 후에만** 한다
- 빈 날짜는 `formatDate`에서 오류가 나므로 매퍼·zod에서 거른다. 시각이 포함된 날짜는 한국 시간 날짜로 바꾼다
- 검증에 실패한 행은 조용히 버리지 않고 로그를 남긴다
- 캐시 API(`unstable_cache`)는 구현 전에 `node_modules/next/dist/docs/`에서 다시 확인한다

## 구현 시 검증

1. `npm run typecheck` → `lint` → `format:check` → `test:run` → `build`
2. 매퍼 테스트: 정상 값, `null`, 빈 배열, 여러 조각 텍스트, 모르는 상태, 시각 포함 날짜
3. Playwright로 `/dashboard` 목록·검색·정렬 확인, Notion 수정이 약 1분 뒤 반영되는지 확인
4. 브라우저로 전달되는 파일에 토큰이 없는지 확인
5. `code-reviewer` 에이전트로 변경분 검토

## PRD 작성 전에 정할 것

- Notion에 둘 데이터(주문, 견적서, 청구서 등)
- 쓰기 기능의 시점(쓰기 전에 인증 필요)
- 사용자(본인, 팀원, 외부 고객)
- 데이터의 중요도(번호 중복 불가·결제라면 PostgreSQL 권장)
- 예상 건수와 Notion 요금제
