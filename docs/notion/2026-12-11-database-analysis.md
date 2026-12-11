# Notion API를 데이터베이스로 쓰는 방법: 분석 보고서

2026-12-11 기준입니다. 파일, 패키지, Notion 내용은 바꾸지 않았습니다. 예제 코드는 공식 문서와 SDK 5.35.0 타입 정의를 참고했지만, SDK가 없어 **타입 검사와 실제 호출은 하지 못했습니다**.

## 요약

- **쓸 수 있습니다.** 소규모 내부용이면서 Notion에서 입력하고 웹에서 조회하는 구조에 알맞습니다. 정산·결제 원장이나 외부 고객용 서비스에는 권하지 않습니다.
- **권장 조합**은 `@notionhq/client` 5.35.0과 API `2026-12-01`입니다. SDK 기본값이 `2025-09-03`이라 버전을 직접 지정해야 합니다.
- **인증이 먼저입니다.** 지금은 주소만 알면 누구나 `/dashboard`를 볼 수 있어, 실제 고객 데이터를 연결하면 그대로 공개됩니다.
- **무료 요금제는 먼저 확인해야 합니다.** 행 하나가 블록 하나로 계산되고, 워크스페이스에 따라 누적 1,000개나 5,000개에서 생성이 막힙니다.

### 저장소 상태

파일 경로는 프로젝트 루트 기준입니다.

- Notion 연동 코드와 `@notionhq/client`가 없습니다. PRD도 찾지 못했습니다.
- 폴더 이름은 invoice지만 내용은 스타터킷이고, 견적서·청구서 코드가 없습니다.
- Node 24.11.1과 TypeScript 5.9.3은 SDK 요구 사항(Node 22 이상, TypeScript 5.9 이상)을 충족합니다.
- 연결된 Notion을 "견적서 청구서 주문"으로 한 번 검색했고, 상위 5건에 관련 데이터베이스는 없었습니다. 없다고 단정할 수는 없습니다.

## 1. 핵심 개념과 버전

| 개념 | 비유 | 역할 |
| --- | --- | --- |
| database | 엑셀 파일 | data source를 담는 컨테이너 |
| data source | 시트 | 속성(열)과 행을 가짐. 조회 대상 |
| page | 행 | 데이터 한 건 |

database ID와 data source ID는 서로 바꿔 쓸 수 없습니다. [출처](https://developers.notion.com/guides/get-started/upgrade-guide-2025-09-03)

| API 버전 | 주요 변경 |
| --- | --- |
| `2025-09-03` | 조회가 `databases.query`에서 `dataSources.query`로 이동 |
| `2026-03-11` | `archived` 대신 `in_trash` 사용 |
| `2026-12-01` | 목록 조회가 `filter_properties` 없이는 **제목만** 반환. status 그룹 필터는 `group_equals` 사용 |

`2026-12-01`은 SDK 5.33.0부터 지원합니다. 출처: [버전별 변경](https://developers.notion.com/reference/changes-by-version), [SDK](https://github.com/makenotion/notion-sdk-js)

## 2. 사전 준비

1. [Developer portal](https://app.notion.com/developers/connections)에서 **New connection → API token**으로 만듭니다. **Workspace Owner만** 만들 수 있습니다.
2. **Configuration** 탭에서 토큰을 복사하고 권한을 고릅니다. 읽기 전용이면 **Read content**만 켭니다. 쓰기에는 Insert·Update content를 추가합니다.
3. **Content access** 탭에서 데이터베이스를 공유합니다. relation으로 이어진 데이터베이스도 함께 공유합니다.
4. 데이터베이스 설정의 **Manage data sources → Copy data source ID**로 ID를 얻습니다.

토큰 만료 기본값은 "없음"입니다. 만료된 토큰은 401을 냅니다. 출처: [연결 만들기](https://developers.notion.com/guides/connections-and-tokens/internal-connections), [토큰 수명](https://developers.notion.com/guides/connections-and-tokens/token-rotation)

## 3. CRUD 사용법

예제의 속성 이름은 현재 mock의 `Order`에 맞춘 **가정**입니다.

```ts
// 클라이언트 (서버 전용)
const notion = new Client({
  auth: process.env.NOTION_API_KEY,
  notionVersion: "2026-12-01", // 생략하면 2025-09-03이 전송됨
})

// 스키마 조회: database ID로 data source를 찾고 속성을 확인
const database = await notion.databases.retrieve({ database_id: databaseId })
if (isFullDatabase(database)) console.log(database.data_sources)
const schema = await notion.dataSources.retrieve({ data_source_id: dataSourceId })

// 조회: 필터 + 정렬 + 페이지네이션
const response = await notion.dataSources.query({
  data_source_id: dataSourceId,
  filter_properties: ["주문번호", "고객명", "상태", "금액", "주문일"],
  filter: {
    and: [
      { property: "상태", status: { equals: "결제 완료" } },
      { property: "주문일", date: { on_or_after: "2026-12-01" } },
    ],
  },
  sorts: [{ property: "주문일", direction: "descending" }],
  result_type: "page",
  page_size: 100,
  start_cursor: cursor, // 이전 응답의 next_cursor
})

// 생성
await notion.pages.create({
  parent: { type: "data_source_id", data_source_id: dataSourceId },
  properties: {
    주문번호: { title: [{ text: { content: "ORD-1049" } }] },
    금액: { number: 120000 },
    상태: { status: { name: "결제 대기" } },
    주문일: { date: { start: "2026-12-11" } },
  },
})

// 수정: 적지 않은 속성은 그대로 유지
await notion.pages.update({
  page_id: pageId,
  properties: { 상태: { status: { name: "결제 완료" } } },
})

// 삭제: 휴지통으로 이동. false로 복구하며 API로 영구 삭제는 불가
await notion.pages.update({ page_id: pageId, in_trash: true })
```

### 속성 타입별 형식

| 타입 | 읽기 | 쓰기 | 비우기 |
| --- | --- | --- | --- |
| title, rich_text | 조각 배열의 `plain_text`를 이어 붙임 | `[{ text: { content } }]` | `[]` |
| number, email, url | 값 또는 `null` | 값 | `null` |
| select | `select?.name` | `{ name }` (없는 이름이면 옵션이 **새로 생김**) | `null` |
| status | `status?.name` | `{ name }` (기존 옵션만) | `null` (기본 옵션이 있으면 그 값) |
| date | `date?.start`, `end` | `{ start, end }` | `null` |
| checkbox | `true`/`false` | `true`/`false` | `false` |
| relation, people | ID 객체 배열 | `[{ id }]` (**배열 전체 교체**) | `[]` |
| unique_id, formula, rollup | 읽기 전용 | 불가 | 불가 |

[속성 값 문서](https://developers.notion.com/reference/page-property-values)

### 관계·롤업·수식의 주의점

- relation은 페이지 응답에 25건까지만 옵니다. 나머지는 property item 엔드포인트로 읽습니다.
- relation에 한 건을 추가하려면 기존 값을 모두 읽어 함께 보내야 합니다. 한 번에 100건까지입니다.
- 연결된 데이터베이스를 공유하지 않으면 **오류 없이** 값이 비거나 계산이 틀릴 수 있습니다.
- 계산이 복잡하면 `unsupported`가 옵니다. 이 값을 0으로 처리하면 안 됩니다.
- 발행한 청구서 금액은 rollup에만 두지 말고 `number`로 저장합니다. 나중에 단가를 고치면 과거 금액까지 바뀌기 때문입니다.

## 4. 제약과 주의점

| 항목 | 한도 |
| --- | --- |
| 요청 속도 | 연결당 분당 180회 (Business·Enterprise 600회). 워크스페이스 공용 한도도 있음 |
| data source 쿼리 | 연결당 약 초당 3회 |
| 쿼리 결과 | 한 번에 100건, 쿼리당 10,000건 |
| 요청 크기 | 블록 1,000개, 500KB. rich text 한 조각 2,000자 |
| 업로드 파일 URL | 1시간 뒤 만료 |
| 필터 중첩 | 2단계 |

**무료 요금제의 블록 한도**는 다음과 같으며, 행을 지워도 회복되지 않습니다. 유료는 무제한입니다.

| 무료 워크스페이스 | 누적 한도 |
| --- | --- |
| 멤버 2명 이상 | 1,000개 |
| 1인, 2026-11-23 이후 생성 | 5,000개 |
| 1인, 그 이전 생성 | 없음 |

한도에 처음 닿으면 3일 유예 후 생성이 403으로 막힙니다. 조회와 속성 수정은 계속됩니다. 출처: [블록 한도](https://developers.notion.com/reference/workspace-block-limits), [요청 한도](https://developers.notion.com/reference/request-limits)

| 오류 | 흔한 원인 | 대응 |
| --- | --- | --- |
| 400 | 속성 이름·타입 불일치, 한도 초과 | 요청 수정 |
| 401 | 토큰이 틀렸거나 만료됨 | 토큰 교체 |
| 403 | 권한 부족, **무료 블록 한도** | 권한·요금제 확인 |
| 404 | 공유 안 됨, 잘못된 ID | 공유와 ID 종류 확인 |
| 409 | 저장 충돌 | 최신 값 확인 후 재시도 |
| 429, 529 | 속도 초과, 과부하 | SDK가 2회 자동 재시도 |
| 503 | 일시 장애 | **이미 저장됐을 수 있음.** `additional_data.retry_guidance` 확인 |

SDK는 500·503을 GET·DELETE에서만 재시도합니다. POST인 쿼리는 재시도되지 않습니다.

**DB로서의 한계** (앞의 두 항목은 지원한다는 문서를 찾지 못한 것입니다)

- 여러 행을 묶는 트랜잭션이 없습니다. 청구서와 품목을 저장하다 실패하면 일부만 남습니다.
- 일반 속성에 고유 제약이 없습니다. 먼저 조회하고 저장해도 동시 요청은 중복될 수 있습니다. `unique_id` 번호만 유일합니다.
- 쿼리 응답에 합계와 전체 건수가 없고, 커서로만 다음 페이지로 갑니다.
- 사용자가 Notion에서 속성이나 옵션 이름을 바꾸면 앱이 깨집니다.

## 5. 이 프로젝트에 적용하는 방법

### 인증이 없다는 점의 의미 (가장 중요)

- `src/components/forms/login-form.tsx:38-41`은 비밀번호를 확인하지 않고 `/dashboard`로 이동합니다. 접근을 막는 `proxy.ts`도 없습니다.
- `src/app/(dashboard)/dashboard/page.tsx:31`은 주문 **전체**를 클라이언트 컴포넌트로 넘깁니다. 화면에 10건만 보여도 모든 고객명·이메일이 브라우저로 갑니다.
- `robots.ts`의 차단은 검색엔진용일 뿐 접근 제한이 아닙니다.
- 토큰을 서버에 숨겨도 이 문제는 풀리지 않습니다. 앱이 토큰 권한으로 대신 조회해 주기 때문입니다.
- 서버 액션은 화면을 거치지 않고 POST로 호출할 수 있어, 쓰기를 만들면 외부인이 데이터를 바꿀 수 있습니다. 액션마다 권한을 확인해야 합니다(`node_modules/next/dist/docs/app/guides/data-security.md`).

**인증 전에는 가짜 데이터로 로컬에서만 시험하기를 권합니다.** 비밀번호는 Notion에 두지 말고 별도 인증 서비스를 씁니다.

### 권장 파일 구성

| 파일 | 작업 |
| --- | --- |
| `src/lib/notion/client.ts` | 신규. `server-only`, 클라이언트 생성 |
| `src/lib/notion/queries.ts` | 신규. `server-only`, 조회와 캐시 |
| `src/lib/notion/mappers.ts` | 신규. Notion 응답을 앱 타입으로 변환 |
| `src/lib/notion/mappers.test.ts` | 신규. 변환 테스트 |
| `src/lib/validations/order.ts` | 신규. zod 스키마. `Order` 타입과 상태 이름표를 mock에서 옮김 |
| `src/app/(dashboard)/dashboard/page.tsx` | 수정. `async`로 바꾸고 mock 대신 조회 함수 호출 |
| `src/components/sections/dashboard/data-table.tsx` | 수정. 46행 타입 import |
| `src/components/sections/dashboard/data-table-columns.tsx` | 수정. 22-26행 import |
| `.env.example` | 수정. `NOTION_API_KEY`, `NOTION_ORDERS_DATA_SOURCE_ID` 추가 |

`server-only`는 Next.js가 내부에서 처리하므로 설치하지 않아도 됩니다. `mappers.ts`에는 Vitest로 테스트할 수 있도록 넣지 않습니다.

### 캐싱과 재검증

`cacheComponents`가 꺼져 있으므로 현재 구조에서는 `unstable_cache`를 씁니다.

```ts
// 60초 캐시: Notion에서 고친 내용은 최대 1분 정도 늦게 반영됨
export const getOrders = unstable_cache(fetchOrders, ["notion-orders"], {
  tags: ["orders"],
  revalidate: 60,
})
```

- **앱에서 저장한 뒤**: 서버 액션에서 `updateTag("orders")`를 호출합니다. `unstable_cache` 태그와의 조합은 문서에 명시되지 않아 구현 때 확인이 필요합니다.
- **Notion에서 고친 뒤**: 처음에는 60초 재검증이면 충분합니다. 더 빨라야 하면 웹훅에서 서명을 확인하고 `revalidateTag("orders", "max")`를 호출합니다. 웹훅도 보통 1분 안팎 걸리고 공개 HTTPS 주소가 필요합니다.
- 이 캐시는 모든 사용자가 공유하므로, 사용자별 데이터는 넣지 않습니다.

### zod 검증과 화면 교체 시 주의점

Notion 원본 → 매퍼 → zod `safeParse` → 화면 순서로 넘깁니다. 잘못된 행은 조용히 버리지 말고 로그를 남기고 건수를 표시합니다.

```ts
export const orderSchema = z.object({
  id: z.string().min(1),
  customer: z.string(),
  email: z.email(),
  status: z.enum(["pending", "paid", "shipped", "cancelled"]),
  amount: z.number(),
  createdAt: z.iso.date(), // YYYY-MM-DD
})
```

1. **빈 날짜**: `formatDate`는 빈 문자열에서 오류를 냅니다. 매퍼나 zod에서 걸러야 합니다.
2. **시각이 포함된 날짜**: 한국 시간으로 바꾼 뒤 날짜만 남깁니다. 그대로 쓰면 서버와 브라우저의 날짜가 달라질 수 있습니다.
3. **목록 표**: 검색·정렬·마지막 페이지 버튼이 전체 데이터를 전제로 합니다(`src/components/sections/dashboard/data-table.tsx:78-89`). 1,000건 정도까지는 전체 조회 + 캐시로 유지하고, 그 이상이면 "더 보기" 방식으로 바꾸는 편이 낫습니다(추정).
4. **지표 카드**: 주문 데이터만으로는 전환율을 계산할 수 없어, 빼거나 별도 출처가 필요합니다.

### 테스트

- `mappers.test.ts`: 정상 값, `null`, 빈 배열, 여러 조각 텍스트, 모르는 상태 이름, 시각이 포함된 날짜를 확인합니다. 실제 API는 호출하지 않습니다.
- 이후 `typecheck → lint → format:check → test:run → build`를 실행하고 Playwright로 화면을 확인합니다.

### 권장 순서

1. 결정 사항 확정, Notion 준비
2. 가짜 데이터로 읽기 전용 목록을 로컬에서 구현
3. **인증 연결** 후 실제 데이터 사용과 배포
4. 필요하면 쓰기, 그다음 웹훅 추가

## 6. 적합성 판단 (의견)

| 적절한 경우 | 적절하지 않은 경우 |
| --- | --- |
| 1인·소규모 팀의 내부 도구 | 외부 고객이 가입해 쓰는 서비스 |
| Notion에서 입력하고 웹은 조회 위주 | 동시 쓰기가 많음 |
| 수백~수천 건 | 수만 건 이상, 복잡한 검색·집계 |
| 1분 정도의 지연을 허용 | 즉시 반영이 필요 |
| 중복·일부 저장을 사람이 고칠 수 있음 | 세금계산서·결제처럼 정확성이 필수 |

이 프로젝트에는 **Notion을 관리자 입력 화면으로, 웹앱을 읽기 전용 조회 화면으로** 쓰기를 추천합니다. 청구서 번호의 유일성이나 결제 처리가 필요하면 PostgreSQL 같은 관계형 DB가 낫습니다. 화면을 `queries.ts` 뒤에 두면 나중에 DB를 바꿔도 화면 수정이 적습니다.

## 확인하지 못한 내용

- 예제의 타입 검사와 실제 API 동작
- 사용자의 Notion 요금제, 멤버 수, Workspace Owner 여부
- 사용할 데이터베이스의 실제 속성 이름과 타입

## 사용자 결정이 필요한 질문

1. **무엇을 Notion에 둘까요?** 주문 목록, 견적서·청구서, 또는 둘 다. 폴더 이름과 현재 화면이 달라 가장 먼저 정해야 합니다.
2. **읽기 전용인가요, 쓰기도 필요한가요?** 추천: 읽기 전용부터.
3. **누가 보나요?** 본인, 팀원, 또는 외부 고객. 인증 방식과 공개 범위가 달라집니다.
4. **실제 고객 정보를 넣나요?** 그렇다면 인증을 먼저 구현해야 합니다.
5. **Notion 요금제와 멤버 수는요?** 무료라면 블록 한도에 걸릴 수 있습니다.
6. **이미 만든 데이터베이스가 있나요?** 없다면 스키마 설계부터 합니다.
7. **예상 건수와 허용할 반영 지연은요?** 추천: 1,000건 이하, 1분.
