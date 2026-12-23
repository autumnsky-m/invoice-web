import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Ellipsis,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type GroupAction =
  | { type: "add" }
  | { type: "rename"; category: string }
  | { type: "delete"; category: string; count: number; detailCount: number }

type GroupHeadingProps = {
  category: string
  index: number
  last: boolean
  count: number
  detailCount: number
  disabled: boolean
  collapsed: boolean
  subtotal: string
  onToggle: () => void
  onAdd: () => void
  onMove: (direction: -1 | 1) => void
  onAction: (action: GroupAction) => void
}

export function GroupHeading({
  category,
  index,
  last,
  count,
  detailCount,
  disabled,
  collapsed,
  subtotal,
  onToggle,
  onAdd,
  onMove,
  onAction,
}: GroupHeadingProps) {
  const title = category || "미분류"
  return (
    <TableRow className="bg-accent/65 hover:bg-accent/80 has-aria-expanded:bg-accent/65 @max-2xl:block">
      <TableCell colSpan={10} className="px-3 py-1.5 @max-2xl:block">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            aria-expanded={!collapsed}
            aria-label={title + (collapsed ? " 펼치기" : " 접기")}
            onClick={onToggle}
            title={title}
            className="min-w-0 shrink gap-2 px-1 font-semibold text-accent-foreground hover:bg-accent hover:text-primary aria-expanded:bg-transparent aria-expanded:text-accent-foreground"
          >
            <ChevronDown
              className={cn("transition-transform", collapsed && "-rotate-90")}
              aria-hidden
            />
            <span className="truncate">
              {index + 1}. {title}
            </span>
            <span
              className={cn(
                "shrink-0 text-xs font-normal text-muted-foreground @max-sm:hidden",
                collapsed && "@max-2xl:hidden"
              )}
            >
              항목 {count}개{detailCount > count && ` · 내역 ${detailCount}개`}
            </span>
          </Button>
          {!category && !disabled && !collapsed && (
            <Button
              id="assign-category"
              type="button"
              variant="link"
              size="sm"
              onClick={() => onAction({ type: "rename", category })}
            >
              구분 지정
            </Button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {collapsed && (
              <span className="mr-1 max-w-[38cqw] font-semibold wrap-anywhere whitespace-normal text-accent-foreground tabular-nums">
                <span className="@max-2xl:hidden">소계 </span>
                {subtotal}
              </span>
            )}
            {!disabled && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-accent-foreground hover:bg-card hover:text-primary"
                  aria-label={title + " 행 추가"}
                  onClick={onAdd}
                >
                  <Plus aria-hidden />
                  <span className={cn(collapsed && "@max-2xl:hidden")}>
                    행 추가
                  </span>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="text-accent-foreground hover:bg-card @max-2xl:size-11"
                        aria-label={title + " 구분 더보기"}
                      />
                    }
                  >
                    <Ellipsis aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem
                      onClick={() => onAction({ type: "rename", category })}
                    >
                      <Pencil aria-hidden />
                      구분 이름 변경
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={index === 0}
                      onClick={() => onMove(-1)}
                    >
                      <ArrowUp aria-hidden />
                      위로 이동
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={last} onClick={() => onMove(1)}>
                      <ArrowDown aria-hidden />
                      아래로 이동
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() =>
                        onAction({
                          type: "delete",
                          category,
                          count,
                          detailCount,
                        })
                      }
                    >
                      <Trash2 aria-hidden />
                      구분 삭제
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </div>
      </TableCell>
    </TableRow>
  )
}

export function GroupDialog({
  action,
  names,
  onClose,
  onConfirm,
}: {
  action: GroupAction
  names: string[]
  onClose: () => void
  onConfirm: (name: string) => void
}) {
  const [draft, setDraft] = useState(
    action.type === "rename" ? action.category : ""
  )
  const value = draft.trim()
  const duplicate = names.includes(value)
  if (action.type === "delete")
    return (
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">
              ‘{action.category || "미분류"}’ 구분을 삭제할까요?
            </AlertDialogTitle>
            <AlertDialogDescription>
              이 구분에 속한 항목 {action.count}개와 내역 {action.detailCount}
              개가 함께 삭제됩니다. 이 화면에서 최근 10단계까지 되돌릴 수
              있습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              onClick={() => onConfirm("")}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  const adding = action.type === "add"
  const unchanged = !adding && value === action.category
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogTitle>{adding ? "구분 추가" : "구분 이름 변경"}</DialogTitle>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            if (value && !unchanged) onConfirm(value)
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="category-name">구분명</Label>
            <Input
              id="category-name"
              placeholder="예: 운영 인력"
              value={draft}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setDraft(event.target.value)}
            />
            <DialogDescription>
              {adding
                ? duplicate
                  ? "같은 구분이 있어 해당 구분에 행을 추가합니다."
                  : "새 구분에 첫 번째 품목 행이 함께 추가됩니다."
                : duplicate && !unchanged
                  ? "기존 구분과 하나로 합칩니다. 입력한 품목은 모두 유지됩니다."
                  : "이 구분에 속한 모든 품목의 구분명이 바뀝니다."}
            </DialogDescription>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!value || unchanged}>
              {adding
                ? duplicate
                  ? "행 추가"
                  : "추가"
                : duplicate && !unchanged
                  ? "합치기"
                  : "변경"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
