import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

/**
 * 단위 테스트 설정 (Vitest)
 * - 테스트 파일: 대상 파일 옆에 `*.test.ts(x)`로 둡니다.
 * - 환경: node — 순수 함수·zod 스키마 테스트용.
 *   컴포넌트 렌더링 테스트가 필요해지면 Next.js 공식 가이드대로
 *   jsdom·@testing-library/react·@vitejs/plugin-react를 추가하고 environment를 "jsdom"으로 바꾸세요.
 *   (node_modules/next/dist/docs/app/guides/testing/vitest.md)
 */
export default defineConfig({
  resolve: {
    // tsconfig.json의 "@/*" 경로 별칭을 그대로 사용 (Vite 8 내장 기능)
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(
        new URL("./tests/server-only.ts", import.meta.url)
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
})
