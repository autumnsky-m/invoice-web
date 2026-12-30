import type { QuoteFormValues, Supplier } from "@/lib/validations/quote"

export type QuoteFormat = "excel" | "pdf"
export type QuoteDownload =
  // 버전은 미리보기에서 받을 때만 보냅니다.
  | { status: "published"; revision?: number }
  | {
      status: "draft"
      values: QuoteFormValues
      supplier?: Supplier
      supplierRevision?: number
    }

// 내려받지 못한 이유를 알 수 있으면 그 안내를 돌려줍니다.
export async function downloadQuote(
  id: string,
  format: QuoteFormat,
  index: number,
  data: QuoteDownload
) {
  const path = format === "pdf" ? "pdf?plan=" + (index + 1) : "excel"
  const response = await fetch("/quotes/" + id + "/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (response.status === 429) {
    const seconds = Number(response.headers.get("Retry-After")) || 60
    return `Excel과 PDF는 합쳐서 계정당 1분에 10회까지 내려받을 수 있습니다. ${seconds}초 후 다시 시도해 주세요.`
  }
  if (response.status === 403) return "로그인과 회원 상태를 확인해 주세요."
  if (response.status === 404)
    return "견적서나 선택한 안을 찾을 수 없습니다. 목록을 확인해 주세요."
  if (response.status === 409)
    return "발행 상태나 내용이 바뀌었습니다. 화면을 새로고침해 확인해 주세요."
  if (response.status === 412)
    return "공급자 정보가 바뀌었습니다. 견적을 임시저장하고 화면을 새로고침해 주세요."
  const name = response.headers
    .get("Content-Disposition")
    ?.split("filename*=UTF-8''")[1]
  // 정상 첨부 응답만 내려받아 오류 화면이 파일로 저장되지 않게 합니다.
  if (!response.ok || response.redirected || !name)
    throw new Error("내보내기 실패")
  const link = document.createElement("a")
  link.download = decodeURIComponent(name)
  const url = URL.createObjectURL(await response.blob())
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
