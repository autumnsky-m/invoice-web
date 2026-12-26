import {
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
} from "react"
import { toast } from "sonner"

import { actionFallback } from "@/lib/action-fallback"
import { setAliasAction } from "@/lib/quote-store/actions"

export function useAliasSave(quoteId: string) {
  const [saving, setSaving] = useState(false)

  async function save(value: string, expected: string) {
    if (saving) return "failed" as const
    setSaving(true)
    const result = await setAliasAction(quoteId, value, expected).catch(
      actionFallback(null)
    )
    setSaving(false)
    if (result?.ok) {
      toast.success("별칭을 저장했습니다.")
      return "saved" as const
    }
    if (result?.reason === "alias_conflict") {
      toast.warning(
        `다른 팀원이 별칭을 먼저 바꿨습니다. 지금 별칭: ${result.alias || "(없음)"}`,
        {
          description: `입력한 값은 저장하지 않았습니다: ${value.trim() || "(없음)"}`,
          duration: 15_000,
        }
      )
      return "conflict" as const
    }
    toast.error("별칭을 저장하지 못했습니다. 다시 시도해 주세요.")
    return "failed" as const
  }

  return { save, saving }
}

// 별칭은 운영자용 메모이므로 견적 폼의 제출이나 변경 표시에 영향을 주지 않습니다.
export function useQuoteAlias(quoteId: string, alias: string) {
  const { save, saving } = useAliasSave(quoteId)
  // base는 입력을 시작한 때의 별칭입니다. 그 뒤에 바뀐 값은 덮지 않습니다.
  const [draft, setDraft] = useState<{ value: string; base: string } | null>(
    null
  )
  return {
    value: draft?.value ?? alias,
    readOnly: saving,
    "aria-busy": saving,
    onChange(event: ChangeEvent<HTMLInputElement>) {
      const { value } = event.currentTarget
      setDraft((prev) => ({ value, base: prev?.base ?? alias }))
    },
    async onBlur(event: FocusEvent<HTMLInputElement>) {
      if (saving || draft === null) return
      const value = event.currentTarget.value.trim()
      // 충돌하면 입력을 버리고 새로 받은 별칭을 보여 줍니다.
      if (
        value === alias ||
        value === draft.base ||
        (await save(value, draft.base)) !== "failed"
      )
        setDraft(null)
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
