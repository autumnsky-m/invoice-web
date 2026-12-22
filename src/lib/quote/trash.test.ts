import { describe, expect, it } from "vitest"

import { groupProjects } from "./projects"
import {
  expireTrash,
  expiresAt,
  moveToTrash,
  projectRows,
  resolveTrash,
  type ProjectState,
  type QuotePreview,
} from "./trash"
import type { ProjectFolder, QuoteListRow } from "./types"

const row: QuoteListRow = {
  id: "a",
  title: "겨울 전시",
  clientName: "재단",
  issueDate: "2026-12-22",
  documentNumber: null,
  status: "draft",
  total: 1000,
}
const other = { ...row, id: "b", title: " 겨울   전시 " }
const folder: ProjectFolder = {
  name: row.title,
  quotes: [row, other],
  latestIssueDate: row.issueDate,
  manual: false,
}
const empty: ProjectState = {
  changes: new Map(),
  aliases: new Map(),
  manualNames: [],
  trash: [],
}
const deletedAt = Date.parse("2026-12-22T17:22:10.023+09:00")
const deadline = Date.parse("2027-01-21T17:22:10.023+09:00")
const meta = { id: "first", deletedBy: "operator", deletedAt }
const second = { ...meta, id: "second", deletedAt: deletedAt + 100 }

describe("프로젝트 휴지통", () => {
  it("미분류 견적은 별칭과 함께 숨겼다가 미분류에 복원한다", () => {
    const unnamed = { ...row, title: " " }
    const moved = moveToTrash(
      { ...empty, aliases: new Map([["a", "평면도"]]) },
      { ...unnamed, alias: "평면도" },
      meta
    )
    expect(projectRows([unnamed], moved)).toEqual([])
    expect(moved.changes.get("a")).toBeNull()
    const restored = resolveTrash(moved, "first", "restore", deadline - 1)
    expect(groupProjects(projectRows([unnamed], restored), []).unfiled).toEqual(
      [{ ...unnamed, alias: "평면도" }]
    )
    expect(restored.trash).toEqual([])
    expect(restored.changes.has("a")).toBe(false)
  })

  it("발행 중인 견적은 단독으로도 폴더째로도 이동하지 않는다", () => {
    const published = { ...other, status: "published" as const }
    expect(moveToTrash(empty, published, meta)).toBe(empty)
    expect(
      moveToTrash(empty, { ...folder, quotes: [row, published] }, meta)
    ).toBe(empty)
    const changed = {
      ...empty,
      changes: new Map([["b", { row: published, sharePath: null }]]),
    }
    expect(moveToTrash(changed, folder, meta)).toBe(changed)
    expect(changed.changes.has("a")).toBe(false)
  })

  it("발행 취소한 견적의 안·품목, 번호, 링크와 취소 상태를 유지한다", () => {
    const preview: QuotePreview = {
      row: { ...row, documentNumber: "S-miles : 20261222_02" },
      values: {
        ...row,
        notice: "안내",
        venue: "전시장",
        paymentTerms: "후불",
        eventPeriod: "2일",
        validDays: 7,
        managementRate: 0,
        profitRate: 0.1,
        roundingUnit: 1,
        plans: [
          {
            id: "p",
            position: 0,
            name: "시안",
            items: [
              {
                id: "i",
                position: 0,
                category: "인력",
                name: "안내",
                description: "입구",
                quantity: 1,
                days: 2,
                unitPrice: 500,
                note: "",
                excluded: false,
              },
            ],
          },
        ],
      },
      sharePath: "/q/preview",
    }
    const state = { ...empty, changes: new Map([["a", preview]]) }
    const restored = resolveTrash(
      moveToTrash(state, preview.row, meta),
      "first",
      "restore",
      deletedAt + 1
    )
    expect(restored).toEqual(state)
    expect(restored.changes.get("a")?.row.status).toBe("draft")
  })

  it("폴더에서 한 건을 복원한 뒤 나머지를 영구 삭제해도 복원한 견적은 남는다", () => {
    const moved = moveToTrash(empty, folder, meta)
    const partial = resolveTrash(moved, "first", "restore", deletedAt + 1, "a")
    expect(expiresAt(partial.trash[0])).toBe(deadline)
    expect(partial.trash[0].quotes.map((q) => q.row.id)).toEqual(["b"])
    expect(resolveTrash(partial, "first", "purge", deletedAt + 2, "a")).toBe(
      partial
    )
    const purged = resolveTrash(partial, "first", "purge", deletedAt + 3)
    expect(projectRows(folder.quotes, purged)).toEqual([row])
    expect(purged.trash).toEqual([])
  })

  it("마지막 견적을 개별 처리하면 자동 폴더만 없어진다", () => {
    for (const manual of [true, false]) {
      const moved = moveToTrash(
        { ...empty, manualNames: manual ? [folder.name] : [] },
        { ...folder, manual, quotes: [row] },
        meta
      )
      const purged = resolveTrash(moved, "first", "purge", deletedAt + 1, "a")
      expect(purged.trash).toHaveLength(manual ? 1 : 0)
      expect(purged.manualNames).toEqual([])
      const result = resolveTrash(purged, "first", "restore", deletedAt + 2)
      expect(result.manualNames).toEqual(manual ? [folder.name] : [])
      expect(result.changes.get("a")).toBeNull()
    }
  })

  it("직접 만든 빈 폴더를 이동·복원하고 같은 이름의 새 폴더를 덮어쓰지 않는다", () => {
    const state = { ...empty, manualNames: [folder.name] }
    const moved = moveToTrash(
      state,
      { ...folder, manual: true, quotes: [] },
      meta
    )
    expect(moved.manualNames).toEqual([])
    expect(resolveTrash(moved, "first", "restore", deletedAt + 1)).toEqual(
      state
    )
    const recreated = { ...moved, manualNames: [folder.name] }
    expect(resolveTrash(recreated, "first", "restore", deletedAt + 1)).toEqual(
      state
    )
    expect(resolveTrash(recreated, "first", "purge", deletedAt + 1)).toEqual(
      state
    )
  })

  it("같은 이름의 기존 폴더에 합쳐도 별도로 이동한 견적은 복원하지 않는다", () => {
    const first = moveToTrash(empty, row, meta)
    const next = moveToTrash(first, { ...folder, quotes: [other] }, second)
    const restored = resolveTrash(next, "second", "restore", deletedAt + 200)
    const third = { ...row, id: "c" }
    const { folders } = groupProjects(
      projectRows([row, other, third], restored),
      []
    )
    expect(folders).toHaveLength(1)
    expect(folders[0].quotes.map((q) => q.id)).toEqual(["b", "c"])
    expect(restored.trash[0].id).toBe("first")
  })

  it("정확히 720시간이 지나면 복원을 차단하고 별칭과 임시 내용을 지운다", () => {
    const moved = moveToTrash(
      {
        ...empty,
        aliases: new Map([["a", "요청안"]]),
        changes: new Map([["a", { row, sharePath: null }]]),
      },
      row,
      meta
    )
    expect(expireTrash(moved, deadline - 1)).toBe(moved)
    const expired = expireTrash(moved, deadline)
    expect(expired.trash).toEqual([])
    expect(expired.aliases.size).toBe(0)
    expect(expired.changes.get("a")).toBeNull()
    expect(resolveTrash(moved, "first", "restore", deadline)).toEqual(expired)
    expect(resolveTrash(moved, "first", "restore", deadline + 1)).toEqual(
      expired
    )
    expect(resolveTrash(moved, "first", "purge", deadline - 1)).toEqual(expired)
    expect(projectRows([row], expired)).toEqual([])
    expect(moveToTrash(expired, row, second)).toBe(expired)
  })

  it("복원 후 재이동하면 새 만료일을 적용하고 이전 실행 취소를 무시한다", () => {
    const first = moveToTrash(empty, row, meta)
    expect(moveToTrash(first, row, second)).toBe(first)
    const again = moveToTrash(
      resolveTrash(first, "first", "restore", deletedAt + 1),
      row,
      second
    )
    expect(expiresAt(again.trash[0])).toBe(deadline + 100)
    expect(resolveTrash(again, "first", "restore", deadline)).toBe(again)
    expect(expireTrash(again, deadline + 100).trash).toEqual([])
  })

  it("동시에 보관 중인 여러 항목 중 만료된 묶음만 제거한다", () => {
    const moved = moveToTrash(moveToTrash(empty, row, meta), other, second)
    expect(moved.trash.map((entry) => entry.id)).toEqual(["second", "first"])
    const next = expireTrash(moved, deadline)
    expect(next.trash.map((entry) => entry.id)).toEqual(["second"])
    expect(
      projectRows(
        folder.quotes,
        resolveTrash(next, "second", "restore", deadline + 1)
      )
    ).toEqual([other])
  })
})
