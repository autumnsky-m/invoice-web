import "server-only"
import { createSupabaseClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

type Export =
  | { kind: "pdf"; token: string }
  | { kind: "excel" }
  | { kind: "minutes_shared_pdf"; token: string }
  | { kind: "minutes_word" | "minutes_pdf" }

async function checkLimit(input: Export) {
  switch (input.kind) {
    case "pdf":
      return createAdminClient().rpc("quote_pdf_wait", {
        p_token: input.token,
      })
    case "minutes_shared_pdf":
      return createAdminClient().rpc("shared_minutes_pdf_wait", {
        p_token: input.token,
      })
    case "excel":
      return (await createSupabaseClient()).rpc("excel_export_wait")
    default:
      return (await createSupabaseClient()).rpc("minutes_export_wait", {
        p_format: input.kind === "minutes_word" ? "word" : "pdf",
      })
  }
}

export async function exportWait(input: Export) {
  const result = await checkLimit(input)
  const publicLink = input.kind === "pdf" || input.kind === "minutes_shared_pdf"
  const value = result.data
  if (
    result.error ||
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value > 60 ||
    value < (publicLink ? -1 : 0)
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
  const event = JSON.stringify({
    event: kind.startsWith("minutes_") ? "minutes_export" : "quote_export",
    kind,
    stage,
    status,
  })
  if (status === 429) console.warn(event)
  else console.error(event)
}
