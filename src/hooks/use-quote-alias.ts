import {
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
} from "react"
import { toast } from "sonner"

import { setAliasAction } from "@/lib/quote-store/actions"

export function useAliasSave(quoteId: string) {
  const [saving, setSaving] = useState(false)

  async function save(value: string) {
    if (saving) return false
    setSaving(true)
    const result = await setAliasAction(quoteId, value).catch(() => null)
    setSaving(false)
    if (result?.ok) return true
    toast.error("별칭을 저장하지 못했습니다. 다시 시도해 주세요.")
    return false
  }

  return { save, saving }
}

// 별칭은 운영자용 메모이므로 견적 폼의 제출이나 변경 표시에 영향을 주지 않습니다.
export function useQuoteAlias(quoteId: string, alias: string) {
  const { save, saving } = useAliasSave(quoteId)
  const [draft, setDraft] = useState<string | null>(null)
  return {
    value: draft ?? alias,
    readOnly: saving,
    "aria-busy": saving,
    onChange(event: ChangeEvent<HTMLInputElement>) {
      setDraft(event.currentTarget.value)
    },
    async onBlur(event: FocusEvent<HTMLInputElement>) {
      if (saving || draft === null) return
      const value = event.currentTarget.value.trim()
      if (value === alias || (await save(value))) setDraft(null)
    },
    onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (
        event.nativeEvent.isComposing ||
        !["Enter", "Escape"].includes(event.key)
      )
        return
      event.preventDefault()
      if (saving) return
      if (event.key === "Escape") event.currentTarget.value = alias
      event.currentTarget.blur()
    },
  }
}
