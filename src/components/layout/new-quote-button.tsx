"use client"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"

/** TODO: Task 011에서 견적을 생성한 뒤 반환된 주소로 이동합니다. */
export function NewQuoteButton({
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { openDraft, opening } = useQuotePreviews()

  return (
    <Button
      {...props}
      type="button"
      disabled={opening || props.disabled}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) openDraft()
      }}
    />
  )
}
