import { Noto_Sans_KR } from "next/font/google"

// 루트 레이아웃과 이를 대체하는 전역 오류 화면이 같은 글꼴을 사용합니다.
export const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
})
