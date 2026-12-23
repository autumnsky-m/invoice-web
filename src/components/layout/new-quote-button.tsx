"use client"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"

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
