import { LockKeyhole } from "lucide-react"
import { useId } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useQuoteAlias } from "@/hooks/use-quote-alias"

/** 운영자에게만 보이는 별칭은 견적서의 저장·발행 필드와 분리합니다. */
export function QuoteAliasInput({ quoteId }: { quoteId: string }) {
  const id = useId()
  const alias = useQuoteAlias(quoteId)

  return (
    <div className="grid items-center gap-2 @xs:grid-cols-[var(--label-width,4.75rem)_minmax(0,1fr)]">
      <Label htmlFor={id} className="text-[13px] text-muted-foreground">
        견적 별칭
      </Label>
      <div className="relative">
        <Input
          key={quoteId}
          {...alias}
          id={id}
          aria-describedby={`${id}-access`}
          autoComplete="off"
          placeholder="별칭 입력 (선택)"
          className="h-9 border-input/60 pr-20 pl-2.5 hover:border-ring"
        />
        <span
          id={`${id}-access`}
          className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center gap-1 text-xs font-medium text-muted-foreground"
        >
          <LockKeyhole className="size-3.5" aria-hidden />
          운영자용
        </span>
      </div>
    </div>
  )
}
