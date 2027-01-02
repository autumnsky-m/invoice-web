import type { NextConfig } from "next"

/**
 * 모든 응답에 붙는 기본 보안 헤더
 * CSP(Content-Security-Policy)는 서비스마다 허용할 외부 리소스가 달라 포함하지 않았습니다.
 * 필요하면 node_modules/next/dist/docs/app/guides/content-security-policy.md를 참고해 추가하세요.
 */
const securityHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  // 응답의 Content-Type을 브라우저가 임의로 추측하지 않도록 함 (MIME 스니핑 방지)
  { key: "X-Content-Type-Options", value: "nosniff" },
  // 다른 사이트로 이동할 때 주소 전체 대신 도메인만 전달
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // 다른 사이트가 이 사이트를 iframe으로 감싸지 못하게 함 (클릭재킹 방지)
  { key: "X-Frame-Options", value: "DENY" },
  // 쓰지 않는 브라우저 기능(카메라·마이크·위치) 차단 — 필요해지면 해당 항목을 수정하세요.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
]

const pdfFonts = [
  "./assets/fonts/pretendard/*",
  "./assets/fonts/noto-sans-kr/*",
]

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    "/q/*/pdf": pdfFonts,
    "/quotes/*/pdf": pdfFonts,
    "/minutes/*/pdf": pdfFonts,
    "/m/*/pdf": pdfFonts,
  },
  // 고객·초대 링크의 토큰과 로그인 복귀 코드가 개발 서버 요청 기록에 남지 않도록 합니다.
  // 서버 함수 기록은 인자(초대 링크 등)까지 남기므로 끕니다.
  logging: {
    incomingRequests: {
      ignore: [/^\/(?:q|m|invite)\//, /^\/auth\//, /^\/account\/mfa/],
    },
    serverFunctions: false,
  },
  // <Link href>·router.push의 주소를 실제 페이지 목록과 대조해 타입 검사
  typedRoutes: true,
  // 응답 헤더에서 "X-Powered-By: Next.js" 제거 (서버 정보 노출 방지)
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/account/mfa",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/:scope(q|m|auth|invite)/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ]
  },
}

export default nextConfig
