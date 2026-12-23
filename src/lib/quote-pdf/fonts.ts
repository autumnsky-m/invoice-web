import "server-only"

import path from "node:path"
import { Font } from "@react-pdf/renderer"

export const family = "Pretendard"
const folder = path.join(process.cwd(), "assets", "fonts", "pretendard")

if (!Font.getRegisteredFontFamilies().includes(family)) {
  Font.register({
    family,
    fonts: [
      { src: path.join(folder, "Pretendard-Regular.woff"), fontWeight: 400 },
      { src: path.join(folder, "Pretendard-Bold.woff"), fontWeight: 700 },
    ],
  })
}

// 긴 단어도 좁은 표 칸에 맞춰 나누되 원문에 없는 하이픈은 인쇄하지 않습니다.
Font.registerHyphenationCallback((word) =>
  /\p{Script=Hangul}/u.test(word) || word.length > 6
    ? Array.from(word, (string) => ({ string, hyphen: null }))
    : [word]
)
