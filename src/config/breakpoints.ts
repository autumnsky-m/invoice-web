/**
 * 반응형 기준값 (px) — Tailwind CSS 기본 브레이크포인트와 동일하게 유지합니다.
 * react-responsive의 useMediaQuery와 함께 사용하세요.
 *
 * @example
 * const isDesktop = useMediaQuery({ minWidth: breakpoints.lg })
 */
export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536,
} as const

export type Breakpoint = keyof typeof breakpoints
