// 고객용 웹과 A4 PDF의 견적 내역 표에서 같은 열 순서와 너비(%)를 사용합니다.
export const itemColumns = [
  { key: "name", width: 11, align: "left" },
  { key: "description", width: 31, align: "left" },
  { key: "quantity", width: 6, align: "center" },
  { key: "days", width: 6, align: "center" },
  { key: "unitPrice", width: 15, align: "right" },
  { key: "amount", width: 16, align: "right" },
  { key: "note", width: 15, align: "left" },
] as const

export type ItemColumnKey = (typeof itemColumns)[number]["key"]
export type SizedColumnKey = Exclude<ItemColumnKey, "description">

// 직접 조정하는 열의 최소 너비입니다. 단위는 7열 폭의 1/1000이며 DB 검사와 같은 값입니다.
// 단가·금액은 큰 금액이 두 줄로 나뉘지 않을 만큼 남깁니다.
export const columnMinimums: Record<SizedColumnKey, number> = {
  name: 70,
  quantity: 50,
  days: 50,
  unitPrice: 120,
  amount: 130,
  note: 70,
}
export const descriptionMinimum = 200

/** 내역을 뺀 6열의 너비입니다. 내역은 남는 폭을 씁니다. */
export type ColumnWidths = Record<SizedColumnKey, number>

const sizedKeys = Object.keys(columnMinimums) as SizedColumnKey[]

export function descriptionWidth(widths: ColumnWidths) {
  return sizedKeys.reduce((rest, key) => rest - widths[key], 1000)
}

/** 저장한 너비가 없으면 고객 화면과 PDF의 기본 너비를 씁니다. */
export function resolveItemColumns(widths: ColumnWidths | null | undefined) {
  return itemColumns.map((column) => ({
    ...column,
    width: !widths
      ? column.width
      : (column.key === "description"
          ? descriptionWidth(widths)
          : widths[column.key]) / 10,
  }))
}

// 최소값을 맞추느라 내역이 좁아지면 여유가 있는 열에서 돌려받습니다.
function keepDescription(widths: ColumnWidths, minimums: ColumnWidths) {
  const kept = { ...widths }
  let shortage = descriptionMinimum - descriptionWidth(kept)
  for (const key of sizedKeys) {
    if (shortage <= 0) break
    const cut = Math.min(shortage, kept[key] - minimums[key])
    kept[key] -= cut
    shortage -= cut
  }
  return kept
}

/** 화면 폭이 좁아 비율 최소값으로는 모자라는 열의 최소 픽셀을 비율에 반영합니다. */
export function raiseToPixels(
  widths: ColumnWidths,
  pixels: Partial<ColumnWidths>,
  total: number
): ColumnWidths {
  const raised = { ...widths }
  const minimums = { ...columnMinimums }
  for (const key of sizedKeys) {
    minimums[key] = Math.max(
      columnMinimums[key],
      Math.ceil(((pixels[key] ?? 0) / total) * 1000)
    )
    raised[key] = Math.max(widths[key], minimums[key])
  }
  return keepDescription(raised, minimums)
}

/** 한 열을 delta만큼 넓히거나 좁힙니다. 바뀐 만큼은 내역 칸이 흡수합니다. */
export function resizeColumn(
  widths: ColumnWidths,
  key: SizedColumnKey,
  delta: number,
  minimum = columnMinimums[key]
): ColumnWidths {
  const maximum = widths[key] + descriptionWidth(widths) - descriptionMinimum
  const next = Math.round(widths[key] + delta)
  return {
    ...widths,
    [key]: Math.max(minimum, Math.min(next, maximum)),
  }
}

/** 지금 화면의 열 폭(px)을 비율로 바꿉니다. 최소값보다 좁은 열은 최소값까지 넓힙니다. */
export function fitColumnWidths(
  pixels: Record<ItemColumnKey, number>
): ColumnWidths {
  const total = Object.values(pixels).reduce((sum, width) => sum + width, 0)
  const widths = Object.fromEntries(
    sizedKeys.map((key) => [
      key,
      Math.max(
        columnMinimums[key],
        total ? Math.round((pixels[key] / total) * 1000) : 0
      ),
    ])
  ) as ColumnWidths
  return keepDescription(widths, columnMinimums)
}
