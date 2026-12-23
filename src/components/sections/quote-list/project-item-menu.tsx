import { Ellipsis, Trash2 } from "lucide-react"
import { useId, type ReactNode, type RefObject } from "react"
import { useBoolean } from "usehooks-ts"

import { TrashDialog } from "@/components/sections/trash/trash-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatNumber } from "@/lib/format"
import { RETENTION_DAYS } from "@/lib/quote/trash"
import type { ProjectFolder } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

export function ProjectItemMenu({
  name,
  folder,
  published,
  triggerRef,
  editing,
  onMove,
  children,
}: {
  name: string
  folder?: ProjectFolder
  published?: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  editing?: boolean
  onMove: () => Promise<boolean>
  children?: ReactNode
}) {
  const hintId = useId()
  const confirmation = useBoolean()
  const blocked = folder
    ? folder.quotes.filter((row) => row.status === "published").length
    : Number(!!published)
  const count = folder?.quotes.length ?? 1
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          aria-label={name + (folder ? " 폴더 더보기" : " 더보기")}
          render={
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className={cn(
                "size-9 text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground",
                folder &&
                  "absolute top-1/2 right-2 size-11 -translate-y-1/2 @min-[28rem]:top-3 @min-[28rem]:right-3 @min-[28rem]:size-9 @min-[28rem]:translate-y-0"
              )}
            />
          }
        >
          <Ellipsis className="size-5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={blocked ? "w-56" : "w-44"}
          finalFocus={confirmation.value || editing ? false : undefined}
        >
          {children}
          {children && <DropdownMenuSeparator />}
          <DropdownMenuItem
            className="min-h-10 gap-2 px-2.5"
            variant={blocked ? "default" : "destructive"}
            disabled={!!blocked}
            aria-describedby={blocked ? hintId : undefined}
            onClick={confirmation.setTrue}
          >
            <Trash2 aria-hidden />
            휴지통으로 이동
          </DropdownMenuItem>
          {blocked > 0 && (
            <p
              id={hintId}
              className="px-2.5 pt-0.5 pb-2 text-xs leading-5 break-keep text-muted-foreground"
            >
              {folder
                ? "발행 중인 견적 " +
                  formatNumber(blocked) +
                  "건의 발행을 먼저 취소해 주세요."
                : "먼저 발행을 취소해야 이동할 수 있습니다."}
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <TrashDialog
        action="move"
        open={confirmation.value}
        onOpenChange={confirmation.setValue}
        onConfirm={onMove}
        triggerRef={triggerRef}
        name={name}
      >
        {folder
          ? count
            ? `폴더와 안에 있는 견적 ${formatNumber(count)}건을 함께 이동합니다.`
            : "빈 프로젝트 폴더를 이동합니다."
          : "견적 1건의 모든 안과 품목을 함께 이동합니다."}
        <span className="mt-1 block">
          {RETENTION_DAYS}일 동안 복원할 수 있으며 이후 자동으로 영구
          삭제됩니다.
          {count > 0 &&
            " 이 브라우저에만 보관된 수정 내용은 이동할 때 지워집니다."}
        </span>
      </TrashDialog>
    </>
  )
}
