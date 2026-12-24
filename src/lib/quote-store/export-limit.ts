import "server-only"
import { createSupabaseClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

type Export = { kind: "pdf"; documentNumber: string } | { kind: "excel" }

// PDF는 서버가 확인한 발행번호, Excel은 현재 로그인한 회원을 기준으로 모든 서버가 같은 한도를 적용합니다.
export async function exportWait(input: Export) {
  const result =
    input.kind === "pdf"
      ? await createAdminClient().rpc("pdf_export_wait", {
          p_number: input.documentNumber,
        })
      : await (await createSupabaseClient()).rpc("excel_export_wait")
  const value = result.data
  if (
    result.error ||
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value > 60 ||
    value < (input.kind === "pdf" ? -1 : 0)
  ) {
    throw new Error("다운로드 가능 여부를 확인하지 못했습니다.")
  }
  return value
}

// 요청 주소, 공유 토큰, 회원 정보, 원본 예외는 기록하지 않습니다.
export function logExport(
  kind: Export["kind"],
  stage: "limit" | "generate" | "read",
  status: 429 | 503
) {
  const event = JSON.stringify({ event: "quote_export", kind, stage, status })
  if (status === 429) console.warn(event)
  else console.error(event)
}
