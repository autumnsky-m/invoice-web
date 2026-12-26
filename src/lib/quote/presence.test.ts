import { describe, expect, it } from "vitest"

import {
  quoteLiveSchema,
  remoteChange,
  remoteChangeMessage,
  type QuoteLive,
} from "./presence"

const base = { revision: 3, status: "draft" as const }
const other = { name: "검토 회원", isSelf: false }
const active = (value: Partial<Extract<QuoteLive, { state: "active" }>>) =>
  quoteLiveSchema.parse({
    state: "active",
    revision: 3,
    status: "draft",
    changedBy: other,
    viewers: [],
    ...value,
  })

describe("다른 화면의 변경 판정", () => {
  it("읽어 둔 버전과 같거나 이전이면 알리지 않는다", () => {
    expect(remoteChange(active({}), base)).toBeNull()
    expect(remoteChange(active({ revision: 2 }), base)).toBeNull()
  })

  it.each([
    ["draft", "draft", "saved"],
    ["draft", "published", "published"],
    ["published", "draft", "unpublished"],
    ["published", "published", "saved"],
  ] as const)("%s에서 %s 상태로 버전이 오르면 %s", (from, to, kind) => {
    expect(
      remoteChange(active({ revision: 4, status: to }), {
        revision: 3,
        status: from,
      })
    ).toEqual({
      kind,
      by: other.name,
      isSelf: false,
      revision: 4,
      status: to,
    })
  })

  // 화면이 주기적으로 받는 상태를 차례로 넣고 알림이 생긴 순서를 돌려줍니다.
  function follow(
    from: { revision: number; status: "draft" | "published" },
    lives: QuoteLive[]
  ) {
    const kinds: string[] = []
    let previous = null
    for (const live of lives) {
      const change = remoteChange(live, from, previous)
      if (!change) continue
      kinds.push(change.kind)
      previous = change
    }
    return kinds
  }

  it("같은 상태를 다시 받아도 저장으로 바꿔 알리지 않는다", () => {
    const trash = quoteLiveSchema.parse({ state: "trash", changedBy: other })
    const restored = active({ revision: 5 })
    expect(follow(base, [trash, trash, restored, restored, restored])).toEqual([
      "trash",
      "restored",
    ])
  })

  it("직전에 본 발행 상태를 기준으로 발행 취소와 저장을 구별한다", () => {
    const published = active({ revision: 4, status: "published" })
    const unpublished = active({ revision: 5 })
    expect(follow(base, [published, unpublished, unpublished])).toEqual([
      "published",
      "unpublished",
    ])
    expect(
      follow({ revision: 3, status: "published" as const }, [
        active({ revision: 4 }),
        active({ revision: 5 }),
      ])
    ).toEqual(["unpublished", "saved"])
  })

  it("휴지통 이동·복원·영구 삭제를 구별한다", () => {
    const trash = remoteChange(
      quoteLiveSchema.parse({ state: "trash", changedBy: other }),
      base
    )
    expect(trash?.kind).toBe("trash")
    expect(remoteChange(active({ revision: 5 }), base, trash)?.kind).toBe(
      "restored"
    )
    expect(remoteChange({ state: "gone" }, base)?.kind).toBe("gone")
  })

  it("누가 바꿨는지에 따라 문구를 만든다", () => {
    const change = { kind: "saved", revision: 4, status: "draft" } as const
    expect(
      remoteChangeMessage({ ...change, by: "김회원", isSelf: false })
    ).toBe("김회원님이 이 견적을 저장했습니다.")
    expect(remoteChangeMessage({ ...change, by: "나", isSelf: true })).toBe(
      "다른 화면에서 이 견적을 저장했습니다."
    )
    expect(remoteChangeMessage({ ...change, by: null, isSelf: false })).toBe(
      "다른 회원이 이 견적을 저장했습니다."
    )
  })
})
