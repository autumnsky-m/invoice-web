"use client"

import { useRouter } from "next/navigation"
import { useState, type ComponentProps, type ReactNode } from "react"

import { QuoteEditor } from "./quote-editor"

type EditorProps = Omit<ComponentProps<typeof QuoteEditor>, "onReload">

// 다른 회원의 작업으로 서버가 다시 그려져도 작성 중인 화면은 처음 받은 내용으로 유지합니다.
// 휴지통으로 옮겨진 경우에도 입력을 새 견적으로 남길 수 있게 화면을 닫지 않습니다.
// 내가 발행하거나 발행을 취소한 경우에만 그 버전 이상의 서버 내용으로 화면을 새로 엽니다.
export function QuoteEditorSession({
  editor,
  fallback,
}: {
  // 휴지통에 있으면 null이며, 처음부터 그랬다면 fallback을 보여 줍니다.
  editor: EditorProps | null
  fallback: ReactNode
}) {
  const router = useRouter()
  const [loaded, setLoaded] = useState(editor)
  const [wanted, setWanted] = useState<number | null>(null)

  if (editor && (!loaded || (wanted !== null && editor.revision >= wanted))) {
    setLoaded(editor)
    setWanted(null)
  }

  if (!loaded) return fallback

  return (
    <QuoteEditor
      key={`${loaded.revision}:${loaded.status}`}
      {...loaded}
      // 별칭은 견적 버전과 무관하므로 항상 최신 값을 씁니다.
      alias={editor?.alias ?? loaded.alias}
      onReload={(revision) => {
        setWanted(revision)
        router.refresh()
      }}
    />
  )
}
