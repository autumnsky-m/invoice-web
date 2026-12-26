import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import useLocalStorageState from "use-local-storage-state"
import { useDebounceCallback, useEventCallback, useIsClient } from "usehooks-ts"

import {
  getQuoteRecovery,
  quoteDraftKey,
  quoteDraftSchema,
  sameQuoteValues,
  type QuoteDraft,
} from "@/lib/quote/draft"
import type { QuoteFormValues, QuoteStatus } from "@/lib/validations/quote"

// 용량 초과로 메모리에만 남은 복구본은 화면을 다시 열어도 직전 디스크 버전을 기억합니다.
// Symbol 속성은 JSON 직렬화에서 빠지므로 브라우저 저장소에 이력을 쌓지 않습니다.
const previousOnDisk = Symbol("previousOnDisk")
type BrowserDraft = QuoteDraft & { [previousOnDisk]?: string }

const draftChannel = "invoice:trash"
// 저장 공간 부족으로 메모리만 쓴 복구본도 화면을 떠난 뒤 정리할 수 있게 합니다.
const fallbackRemovers = new Map<string, () => void>()

export function clearQuoteDrafts(ids?: string[]) {
  if (!ids) {
    // 먼저 이 탭의 예약된 쓰기를 취소한 다음 디스크·메모리 복구본을 지웁니다.
    window.dispatchEvent(new Event("invoice:logout"))
    for (const remove of fallbackRemovers.values()) remove()
    fallbackRemovers.clear()
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(quoteDraftKey(""))) localStorage.removeItem(key)
      }
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith("quote-project:")) sessionStorage.removeItem(key)
      }
    } catch {
      // 저장소 차단 시에도 로그아웃을 완료합니다.
    }
    return
  }
  if (!ids.length) return
  for (const id of ids) {
    const key = quoteDraftKey(id)
    fallbackRemovers.get(key)?.()
    fallbackRemovers.delete(key)
    try {
      localStorage.removeItem(key)
    } catch {
      // 브라우저 저장소가 비활성화된 경우에도 서버의 이동 결과를 유지합니다.
    }
  }
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(draftChannel)
    channel.postMessage(ids)
    channel.close()
  }
}

/** 이 브라우저에 저장하지 않은 입력이 남아 있는 견적 ID입니다. */
export function quoteDraftIds() {
  const prefix = quoteDraftKey("")
  const keys = new Set(fallbackRemovers.keys())
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) keys.add(key)
    }
  } catch {
    // 저장소가 차단된 브라우저에는 디스크 복구본도 없습니다.
  }
  return Array.from(keys, (key) => key.slice(prefix.length))
}

const serializer = {
  parse: (raw: string) => quoteDraftSchema.parse(JSON.parse(raw)),
  stringify: JSON.stringify,
}

export function useQuoteDraft(
  form: UseFormReturn<QuoteFormValues>,
  id: string,
  status: QuoteStatus,
  saved: QuoteFormValues,
  updatedAt: string
) {
  const isClient = useIsClient()
  const key = quoteDraftKey(id)
  const router = useRouter()
  const moved = useRef(false)
  const owned = useRef<BrowserDraft | undefined>(undefined)
  // 오래된 복구본을 불러온 입력에는 원래의 수정 시각을 남겨 덮어쓰기 대상이 되지 않게 합니다.
  const stamp = useRef<string | null>(null)
  const [stored, setStored, { removeItem, isPersistent }] =
    useLocalStorageState<BrowserDraft>(key, { serializer })
  const [handled, setHandled] = useState(false)
  const {
    getValues,
    subscribe,
    formState: { isDirty },
  } = form
  const recovery =
    isClient && !handled
      ? getQuoteRecovery(stored, id, status, saved, updatedAt)
      : null
  const canWrite = isClient && status === "draft" && !recovery

  useEffect(() => {
    if (!isPersistent && stored) fallbackRemovers.set(key, removeItem)
    else fallbackRemovers.delete(key)
  }, [key, isPersistent, stored, removeItem])

  // 다른 탭이 더 최근에 쓴 복구본은 이 탭의 저장 완료나 입력 취소로 지우지 않습니다.
  // storage 이벤트를 받기 전일 수도 있어 삭제 직전에 실제 버전을 확인합니다.
  function removeOwned(pending?: BrowserDraft) {
    const draft = owned.current ?? pending
    owned.current = undefined
    if (!draft) return
    try {
      const current = window.localStorage.getItem(key)
      if (current) {
        const revision = JSON.parse(current)?.revision
        if (
          !revision ||
          (revision !== draft.revision && revision !== draft[previousOnDisk])
        )
          return
      }
    } catch {
      if (isPersistent) return
    }
    removeItem()
    fallbackRemovers.delete(key)
  }

  // 변경마다 전체 폼을 다시 그리지 않고 마지막 입력을 기록할 때만 값을 읽습니다.
  const persist = useEventCallback(() => {
    if (!canWrite || moved.current) return
    const parsed = quoteDraftSchema.safeParse({
      quoteId: id,
      revision: crypto.randomUUID(),
      updatedAt: stamp.current ?? updatedAt,
      values: getValues(),
    })
    if (!parsed.success) return
    const draft = parsed.data
    if (sameQuoteValues(draft.values, saved) || !isDirty) {
      removeOwned()
      return
    }
    if (stored && sameQuoteValues(stored.values, draft.values)) return
    setHandled(true)
    const previous = owned.current
    const next: BrowserDraft = { ...draft }
    if (previous && previous.revision === stored?.revision) {
      next[previousOnDisk] = isPersistent
        ? previous.revision
        : previous[previousOnDisk]
    }
    owned.current = next
    setStored(next)
    // 화면 이탈 직전 첫 쓰기가 실패하면 다음 렌더가 없어도 메모리 값을 지울 수 있어야 합니다.
    fallbackRemovers.set(key, removeItem)
  })
  const write = useDebounceCallback(persist, 350)

  useEffect(() => {
    function cancelDraft() {
      moved.current = true
      write.cancel()
    }
    window.addEventListener("invoice:logout", cancelDraft)
    return () => window.removeEventListener("invoice:logout", cancelDraft)
  }, [write])

  // 다른 탭이 옮긴 직후 대기 중인 입력이 복구본을 다시 만들지 않도록 합니다.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return
    const channel = new BroadcastChannel(draftChannel)
    channel.onmessage = ({ data }) => {
      if (!Array.isArray(data) || !data.includes(id)) return
      moved.current = true
      write.cancel()
      removeItem()
      router.refresh()
    }
    return () => channel.close()
  }, [id, removeItem, router, write])

  useEffect(() => {
    if (!canWrite) return
    const unsubscribe = subscribe({
      formState: { values: true },
      callback: () => write(),
    })
    const flush = () => {
      write.flush()
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") flush()
    }
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      unsubscribe()
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      flush()
    }
  }, [canWrite, subscribe, write])

  function clear() {
    write.cancel()
    setHandled(true)
    stamp.current = null
    removeOwned(recovery ? stored : undefined)
  }

  function discard() {
    clear()
    // 안내를 띄운 동안 새로 작성한 내용은 이전 복구본과 별도로 취급합니다.
    if (isDirty) write()
  }

  function restore() {
    if (!recovery) return
    setHandled(true)
    owned.current = stored
    stamp.current = recovery.serverChanged ? (stored?.updatedAt ?? null) : null
    form.reset(recovery.values, { keepDefaultValues: true })
  }

  return {
    recovery,
    persist,
    clear,
    discard,
    restore,
    storageUnavailable: isClient && status === "draft" && !isPersistent,
  }
}
