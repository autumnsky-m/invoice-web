import { Copy, Pencil } from "lucide-react"
import { useId, useRef } from "react"
import { useBoolean } from "usehooks-ts"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAliasSave } from "@/hooks/use-quote-alias"
import { quoteDisplayName } from "@/lib/quote/projects"
import type { QuoteListRow } from "@/lib/quote/types"

import { ProjectItemMenu } from "./project-item-menu"

type QuoteRowMenuProps = {
  quote: QuoteListRow
  onDuplicate: (quote: QuoteListRow) => void
  onDelete: (quote: QuoteListRow) => Promise<boolean>
}

export function QuoteRowMenu({
  quote,
  onDuplicate,
  onDelete,
}: QuoteRowMenuProps) {
  const { opening } = useQuotePreviews()
  const { save, saving } = useAliasSave(quote.id)
  const title = quoteDisplayName(quote)
  const published = quote.status === "published"
  const aliasId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const aliasRef = useRef<HTMLInputElement>(null)
  const aliasEditor = useBoolean()
  // 창을 연 때의 값을 기준으로 삼아, 그 사이 바뀐 별칭을 덮지 않습니다.
  const opened = useRef("")

  return (
    <>
      <ProjectItemMenu
        name={title}
        published={published}
        triggerRef={triggerRef}
        editing={aliasEditor.value}
        onMove={() => onDelete(quote)}
      >
        <DropdownMenuItem
          className="min-h-9 gap-2 px-2.5"
          onClick={() => {
            opened.current = quote.alias ?? ""
            aliasEditor.setTrue()
          }}
        >
          <Pencil aria-hidden />
          별칭 변경
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-9 gap-2 px-2.5"
          disabled={opening}
          onClick={() => onDuplicate(quote)}
        >
          <Copy aria-hidden />
          복제
        </DropdownMenuItem>
      </ProjectItemMenu>

      <Dialog
        open={aliasEditor.value}
        onOpenChange={(open) => {
          if (!saving) aliasEditor.setValue(open)
        }}
      >
        <DialogContent
          showCloseButton={false}
          initialFocus={aliasRef}
          finalFocus={triggerRef}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl shadow-lg"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                <Pencil className="size-4.5" aria-hidden />
              </span>
              견적 별칭 변경
            </DialogTitle>
            <DialogDescription className="leading-6 break-keep">
              별칭은 운영자에게만 보입니다. 비워 두고 저장하면 목록에 행사명이
              표시됩니다.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-5"
            aria-busy={saving}
            onSubmit={async (event) => {
              event.preventDefault()
              if (!aliasRef.current) return
              const value = aliasRef.current.value
              // 충돌하면 창을 닫고 목록에 상대의 값을 보여 줍니다.
              if ((await save(value, opened.current)) !== "failed")
                aliasEditor.setFalse()
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor={aliasId}>견적 별칭</Label>
              <Input
                ref={aliasRef}
                id={aliasId}
                name="alias"
                autoComplete="off"
                readOnly={saving}
                defaultValue={quote.alias ?? ""}
                placeholder="별칭 입력 (선택)"
              />
            </div>
            <DialogFooter className="flex-row justify-end">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={saving}
                  />
                }
              >
                취소
              </DialogClose>
              <Button type="submit" size="lg" disabled={saving}>
                {saving ? "저장 중" : "저장"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
