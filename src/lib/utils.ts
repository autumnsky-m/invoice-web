export { cn } from "cn"

/**
 * 현재 주소(pathname)가 메뉴 주소(href) 또는 그 하위 페이지인지 판정합니다.
 * - "/"는 홈에서만 활성 (모든 주소가 "/"로 시작하므로 정확히 일치할 때만)
 * - 그 외는 같은 주소이거나 하위 경로일 때 활성
 *
 * @example
 * isActivePath("/settings/profile", "/settings") // true  — 하위 페이지
 * isActivePath("/settings-old", "/settings")     // false — 이름만 비슷한 다른 페이지
 */
export function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(`${href}/`)
}
