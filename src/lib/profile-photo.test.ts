import { describe, expect, it } from "vitest"

import { movePhoto, photoFileError, zoomPhoto } from "./profile-photo"

describe("프로필 사진 파일", () => {
  const maxBytes = 5 * 1024 * 1024
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff])
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])
  const webp = new TextEncoder().encode("RIFF1234WEBP")

  it.each([
    ["image/jpeg", jpeg],
    ["image/png", png],
    ["image/webp", webp],
  ] as const)(
    "%s는 5MB까지 허용하고 1바이트 초과 시 차단한다",
    (type, header) => {
      expect(photoFileError({ type, size: maxBytes }, header)).toBeUndefined()
      expect(photoFileError({ type, size: maxBytes + 1 }, header)).toContain(
        "5MB"
      )
    }
  )

  it("지원하지 않는 형식과 빈 파일, 형식이 맞지 않는 파일을 거절한다", () => {
    expect(photoFileError({ type: "image/gif", size: 30 }, jpeg)).toContain(
      "JPG"
    )
    expect(photoFileError({ type: "image/png", size: 0 }, png)).toBeDefined()
    expect(photoFileError({ type: "image/jpeg", size: 30 }, png)).toBeDefined()
    expect(
      photoFileError({ type: "image/webp", size: 8 }, webp.slice(0, 8))
    ).toBeDefined()
  })
})

describe("프로필 사진 자르기", () => {
  const landscape = { width: 1200, height: 600 }
  const portrait = { width: 600, height: 1200 }

  it("짧은 변으로 정사각형을 만들고 원본의 가운데에서 시작한다", () => {
    expect(zoomPhoto(landscape)).toEqual({ x: 300, y: 0, size: 600, zoom: 100 })
    expect(zoomPhoto(portrait)).toEqual({ x: 0, y: 300, size: 600, zoom: 100 })
  })

  it("사진을 이동한 뒤 확대해도 기준점과 이전 상태를 보존한다", () => {
    const crop = zoomPhoto(landscape)
    const moved = movePhoto(landscape, crop, 0.25, -0.5)
    expect(moved).toEqual({ x: 150, y: 0, size: 600, zoom: 100 })
    expect(zoomPhoto(landscape, 200, moved)).toEqual({
      x: 300,
      y: 150,
      size: 300,
      zoom: 200,
    })
    expect(crop.x).toBe(300)
  })

  it("크게 드래그해도 가장자리에서 멈추며 축소 시 빈 영역이 생기지 않는다", () => {
    const enlarged = zoomPhoto(portrait, 400)
    expect(enlarged.zoom).toBe(300)
    expect(movePhoto(portrait, enlarged, 10, 10)).toMatchObject({ x: 0, y: 0 })
    const corner = movePhoto(portrait, enlarged, -10, -10)
    expect(corner).toMatchObject({ x: 400, y: 1000 })
    expect(zoomPhoto(portrait, 50, corner)).toEqual({
      x: 0,
      y: 600,
      size: 600,
      zoom: 100,
    })
  })

  it("정사각형 원본도 확대하면 화면 이동 비율에 맞춰 움직인다", () => {
    const square = { width: 320, height: 320 }
    const crop = zoomPhoto(square, 200)
    expect(movePhoto(square, crop, 0.1, -0.1)).toMatchObject({ x: 64, y: 96 })
  })
})
