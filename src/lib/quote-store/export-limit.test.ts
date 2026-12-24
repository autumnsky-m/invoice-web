import { afterEach, expect, it, vi } from "vitest"
import { exportWait, logExport } from "./export-limit"

const { adminRpc, memberRpc } = vi.hoisted(() => ({
  adminRpc: vi.fn(),
  memberRpc: vi.fn(),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc: adminRpc }),
}))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc: memberRpc }),
}))

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

const pdf = { kind: "pdf", documentNumber: "issued" } as const

it("Excel 한도는 현재 회원으로만 확인하고 회원 ID를 전달하지 않는다", async () => {
  memberRpc.mockResolvedValue({ data: 60 })
  expect(await exportWait({ kind: "excel" })).toBe(60)
  expect(memberRpc).toHaveBeenCalledExactlyOnceWith("excel_export_wait")
  expect(adminRpc).not.toHaveBeenCalled()
})

it("PDF는 발행번호로 확인하고 취소된 견적의 응답을 구분한다", async () => {
  adminRpc.mockResolvedValue({ data: -1 })
  expect(await exportWait(pdf)).toBe(-1)
  expect(adminRpc).toHaveBeenCalledExactlyOnceWith("pdf_export_wait", {
    p_number: "issued",
  })
  expect(memberRpc).not.toHaveBeenCalled()
})

it("한도 조회 실패나 잘못된 응답은 다운로드를 허용하지 않는다", async () => {
  for (const data of [-1, null, "0", 0.3, 61]) {
    memberRpc.mockResolvedValueOnce({ data })
    await expect(exportWait({ kind: "excel" })).rejects.toThrow()
  }
  adminRpc.mockResolvedValueOnce({ data: 0, error: { message: "private" } })
  await expect(exportWait(pdf)).rejects.toThrow(
    "다운로드 가능 여부를 확인하지 못했습니다."
  )
})

it("로그에는 내보내기 종류와 처리 단계, 상태 코드만 추가한다", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  logExport("pdf", "limit", 429)
  expect(JSON.parse(warn.mock.calls[0][0])).toEqual({
    event: "quote_export",
    kind: "pdf",
    stage: "limit",
    status: 429,
  })
})
