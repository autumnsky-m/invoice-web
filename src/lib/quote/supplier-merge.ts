import type { Supplier } from "@/lib/validations/quote"

/**
 * 저장이 충돌했을 때 합칠 값을 정합니다.
 * 내가 고친 칸은 내 값을, 나머지는 최신 값을 씁니다.
 * `overlap`은 다른 팀원도 다르게 바꿔서 저장하면 내 값으로 덮이는 칸입니다.
 */
export function mergeSupplier(
  base: Supplier,
  mine: Supplier,
  latest: Supplier
) {
  const keys = Object.keys(latest) as (keyof Supplier)[]
  const edited = keys.filter((key) => mine[key] !== base[key])
  const overlap = edited.filter(
    (key) => latest[key] !== base[key] && latest[key] !== mine[key]
  )
  return { edited, overlap }
}
