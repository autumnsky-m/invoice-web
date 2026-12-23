import { describe, expect, it } from "vitest"

import {
  historyShortcut,
  recordEdit,
  travel,
  type PlanHistory,
  type PlanSnapshot,
} from "./history"

function snapshot(number: number): PlanSnapshot {
  return {
    index: 0,
    plans: [{ id: "one", name: number + "안", position: 0, items: [] }],
  }
}

const empty: PlanHistory = { undo: [], redo: [] }
const first = { label: "안 이름 변경", before: snapshot(1), after: snapshot(2) }

describe("견적 내역 편집 기록", () => {
  it("11번 변경한 뒤 최근 10단계만 양방향으로 이동한다", () => {
    let history = empty
    for (let i = 1; i <= 11; i++)
      history = recordEdit(history, {
        ...first,
        before: snapshot(i),
        after: snapshot(i + 1),
      })
    expect(history.undo).toHaveLength(10)
    for (let i = 11; i >= 2; i--) {
      const result = travel(history, "undo")!
      expect(result.snapshot).toEqual(snapshot(i))
      history = result.history
    }
    expect(travel(history, "undo")).toBeNull()
    for (let i = 3; i <= 12; i++) {
      const result = travel(history, "redo")!
      expect(result.snapshot).toEqual(snapshot(i))
      history = result.history
    }
    expect(travel(history, "redo")).toBeNull()
  })
  it("변경 없는 편집은 다시 실행을 유지하고 새 변경은 비운다", () => {
    const old = travel(recordEdit(empty, first), "undo")!.history
    const same = recordEdit(old, { ...first, after: snapshot(1) })
    expect(same).toBe(old)
    expect(same.redo).toHaveLength(1)
    expect(recordEdit(old, { ...first, after: snapshot(3) }).redo).toHaveLength(
      0
    )
  })
  it("전체 구분을 복구할 때 연결, 직접 금액, 합계 제외와 안 위치를 유지하고 사본을 넘긴다", () => {
    const row = {
      id: "a",
      category: "운영",
      name: "인력",
      quantity: 1,
      days: 1,
      unitPrice: 500,
      description: "첫 내역",
      note: "",
      excluded: false,
      position: 0,
    }
    const items = [
      row,
      {
        ...row,
        id: "b",
        description: "두 번째 내역",
        manualAmount: 0,
        continuesItem: true,
        excluded: true,
        position: 1,
      },
    ]
    const before = {
      index: 1,
      plans: [
        ...snapshot(1).plans,
        { id: "two", position: 1, name: "두 번째", items },
      ],
    }
    const state = recordEdit(empty, {
      label: "안 삭제",
      before,
      after: snapshot(1),
    })
    const undo = travel(state, "undo")!
    expect(undo.snapshot).toEqual(before)
    undo.snapshot.plans[1].items[1].manualAmount = 900
    const redo = travel(undo.history, "redo")!
    expect(redo.snapshot).toEqual(snapshot(1))
    expect(
      travel(redo.history, "undo")!.snapshot.plans[1].items[1].manualAmount
    ).toBe(0)
  })
  it("Windows와 Mac 단축키를 인식하고 조합 중인 입력은 무시한다", () => {
    const key = {
      key: "z",
      ctrlKey: true,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      isComposing: false,
    }
    expect(historyShortcut(key)).toBe("undo")
    expect(historyShortcut({ ...key, ctrlKey: false, metaKey: true })).toBe(
      "undo"
    )
    expect(historyShortcut({ ...key, key: "Y" })).toBe("redo")
    expect(
      historyShortcut({
        ...key,
        key: "Z",
        ctrlKey: false,
        metaKey: true,
        shiftKey: true,
      })
    ).toBe("redo")
    expect(historyShortcut({ ...key, ctrlKey: false })).toBeNull()
    expect(historyShortcut({ ...key, altKey: true })).toBeNull()
    expect(historyShortcut({ ...key, isComposing: true })).toBeNull()
  })
})
