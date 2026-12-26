import { useEffect, useId } from "react"

// 저장하지 않은 입력이 있는 화면들. 하나라도 있으면 벗어나기 전에 확인합니다.
const pending = new Set<string>()

function warn(event: BeforeUnloadEvent) {
  if (pending.size) event.preventDefault()
}

export function useUnsavedGuard(dirty: boolean) {
  const id = useId()

  useEffect(() => {
    if (!dirty) return
    function release() {
      pending.delete(id)
    }
    pending.add(id)
    window.addEventListener("beforeunload", warn)
    // 로그아웃은 복구본을 지우고 이동하므로 다시 묻지 않습니다.
    window.addEventListener("invoice:logout", release)
    return () => {
      release()
      window.removeEventListener("invoice:logout", release)
      if (!pending.size) window.removeEventListener("beforeunload", warn)
    }
  }, [dirty, id])
}

export function confirmLeave() {
  return (
    !pending.size ||
    window.confirm("저장하지 않은 변경이 있습니다. 화면을 나갈까요?")
  )
}

/** `Link`의 `onNavigate`에 연결합니다. 새 탭으로 여는 클릭에는 호출되지 않습니다. */
export function guardNavigation(event: { preventDefault: () => void }) {
  if (!confirmLeave()) event.preventDefault()
}
