import type { FocusEvent, KeyboardEvent } from "react"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"

// 별칭은 운영자용 메모이므로 견적 폼의 제출이나 변경 표시에 영향을 주지 않습니다.
export function useQuoteAlias(quoteId: string) {
  const { aliases, setAlias } = useQuotePreviews()
  const defaultValue = aliases.get(quoteId) ?? ""
  return {
    defaultValue,
    onBlur(event: FocusEvent<HTMLInputElement>) {
      const input = event.currentTarget
      input.value = input.value.trim()
      setAlias(quoteId, input.value)
    },
    onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (
        event.nativeEvent.isComposing ||
        !["Enter", "Escape"].includes(event.key)
      )
        return
      event.preventDefault()
      if (event.key === "Escape") event.currentTarget.value = defaultValue
      event.currentTarget.blur()
    },
  }
}
