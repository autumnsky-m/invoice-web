import { expect, it } from "vitest"
import { expiresAt, DAY_MS } from "./trash"
it("삭제한 시각에서 720시간이 경과하면 만료된다", () => {
  const deletedAt = Date.parse("2026-12-22T17:22:10.023+09:00")
  const deadline = expiresAt({ deletedAt })
  expect(deadline).toBe(Date.parse("2027-01-21T17:22:10.023+09:00"))
  expect(deadline - deletedAt).toBe(30 * DAY_MS)
})
