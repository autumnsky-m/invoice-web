import { describe, expect, it } from "vitest"

import type { MinutesListRow } from "@/lib/minutes/list"

import {
  canMove,
  contentsLabel,
  folderKeyOf,
  moveTargets,
  namesLabel,
  selectionKey,
  trashContentOf,
  trashNameOf,
  trashSelectionOf,
  unmatchedCount,
} from "./selection"
import type { TrashBatch } from "./trash"
import type { ProjectFolder, QuoteListRow } from "./types"

function quote(id: string, patch?: Partial<QuoteListRow>): QuoteListRow {
  return {
    id,
    title: "",
    clientName: "",
    status: "draft",
    documentNumber: null,
    issueDate: "2026-12-24",
    total: 0,
    ...patch,
  }
}

function minutes(id: string, project = ""): MinutesListRow {
  return {
    id,
    project,
    title: "회의",
    author: "",
    meetingDate: "",
    startTime: "",
    endTime: "",
    writtenOn: "2026-12-24",
    status: "draft",
  }
}

const folder: ProjectFolder = {
  name: "가상 행사",
  quotes: [quote("q1", { title: " 가상  행사 " })],
  minutes: [minutes("m1", "가상 행사")],
  latestIssueDate: null,
  manual: true,
  version: "v1",
}

describe("목록 다중 선택", () => {
  it("발행 중인 견적, 공유 중인 회의록과 이를 포함한 폴더는 옮기지 않는다", () => {
    const published = quote("q2", { status: "published" })
    expect(canMove(published)).toBe(false)
    expect(canMove(folder)).toBe(true)
    expect(canMove({ ...folder, quotes: [published] })).toBe(false)
    expect(canMove(minutes("m2"))).toBe(true)
    const shared = { ...minutes("m4"), status: "shared" as const }
    expect(canMove(shared)).toBe(false)
    expect(canMove({ ...minutes("m5"), status: "expired" })).toBe(true)
    expect(canMove({ ...folder, minutes: [shared] })).toBe(false)
  })

  it("고른 폴더에 든 문서는 개별 대상에서 뺀다", () => {
    expect(
      moveTargets([
        folder,
        folder.quotes[0],
        folder.minutes[0],
        quote("q3"),
        minutes("m3", "다른 행사"),
      ])
    ).toEqual([
      {
        kind: "folder",
        name: "가상 행사",
        version: "v1",
        quoteIds: ["q1"],
        minutesIds: ["m1"],
      },
      { kind: "quote", id: "q3" },
      { kind: "minutes", id: "m3" },
    ])
  })

  it("확인 창에는 폴더 안의 문서까지 한 번씩 센다", () => {
    expect(contentsLabel([folder, folder.quotes[0], quote("q3")])).toBe(
      "폴더 1개 · 견적 2건 · 회의록 1건"
    )
    expect(contentsLabel([minutes("m3")])).toBe("견적 0건 · 회의록 1건")
  })

  it("휴지통의 묶음과 폴더 안 문서를 구분한다", () => {
    const batch: TrashBatch = {
      id: "b1",
      actor: "가상 회원",
      deletedAt: 0,
      folder: "가상 행사",
      quotes: folder.quotes,
      minutes: folder.minutes,
    }
    expect(trashSelectionOf({ batch })).toEqual({
      kind: "batch",
      batchId: "b1",
      count: 2,
      minutesIds: ["m1"],
    })
    expect(trashSelectionOf({ batch, child: folder.quotes[0] })).toEqual({
      kind: "quote",
      batchId: "b1",
      quoteId: "q1",
    })
    expect(trashSelectionOf({ batch, child: folder.minutes[0] })).toEqual({
      kind: "minutes",
      batchId: "b1",
      minutesId: "m1",
    })
    expect(trashContentOf({ batch })).toBe(batch)
    const single = { ...batch, folder: undefined, minutes: [] }
    expect(trashContentOf({ batch: single })).toBe(folder.quotes[0])
    expect(trashNameOf({ batch })).toBe("가상 행사")
    expect(trashNameOf({ batch, child: folder.minutes[0] })).toBe("회의")
  })

  it("문서가 든 폴더의 키를 공백을 정리한 이름으로 구한다", () => {
    expect(folderKeyOf(folder.quotes[0])).toBe(selectionKey(folder))
    expect(folderKeyOf(folder.minutes[0])).toBe(selectionKey(folder))
    expect(folderKeyOf(quote("q3"))).toBeUndefined()
    expect(folderKeyOf(folder)).toBeUndefined()
  })

  it("고른 폴더에서 검색어와 맞지 않는 문서를 센다", () => {
    const onlyQuotes = (row: QuoteListRow | MinutesListRow) =>
      !("writtenOn" in row)
    expect(unmatchedCount([folder, quote("q3")], onlyQuotes)).toBe(1)
    expect(unmatchedCount([quote("q3")], () => false)).toBe(0)
  })

  it("이름은 앞의 세 개까지 적는다", () => {
    expect(namesLabel(["가", "나"])).toBe("가, 나")
    expect(namesLabel(["가", "나", "다", "라", "마"])).toBe("가, 나, 다 외 2개")
  })
})
