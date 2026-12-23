import {
  Copy,
  ListOrdered,
  LockKeyhole,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  Redo2,
} from "lucide-react"
import { useState } from "react"
import { useFieldArray, useFormContext } from "react-hook-form"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { QuoteChangeContext, useQuoteHistory } from "@/hooks/use-quote-history"
import { quoteLabels } from "@/lib/quote/labels"

import { ItemsTable } from "./items-table"
import type { QuoteFormValues } from "./quote-editor"

function RenamePlanDialog({
  name,
  onRename,
}: {
  name: string
  onRename: (name: string) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const nextName = draft?.trim()

  return (
    <Dialog
      open={draft !== null}
      onOpenChange={(open) => setDraft(open ? name : null)}
    >
      <DialogTrigger render={<Button type="button" variant="ghost" />}>
        <Pencil aria-hidden />
        이름 변경
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogTitle>안 이름 변경</DialogTitle>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            if (!nextName) return
            if (nextName !== name) onRename(nextName)
            setDraft(null)
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="plan-name">안 이름</Label>
            <Input
              id="plan-name"
              value={draft ?? name}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setDraft(event.target.value)}
              required
            />
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              취소
            </DialogClose>
            <Button type="submit" disabled={!nextName}>
              변경
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function PlanTabs({
  disabled,
  pending,
  index,
  setIndex,
  tableKey,
}: {
  disabled: boolean
  pending: boolean
  index: number
  setIndex: (index: number) => void
  tableKey: number
}) {
  const { control, getValues, setValue } = useFormContext<QuoteFormValues>()
  const { fields, append, update, remove, replace } = useFieldArray({
    control,
    name: "plans",
    keyName: "key",
  })
  const history = useQuoteHistory(index, disabled || pending, (snapshot) => {
    replace(snapshot.plans)
    setIndex(snapshot.index)
  })
  const [deleting, setDeleting] = useState(false)
  const plan = fields[index]
  const canDelete = !disabled && fields.length > 1

  function addPlan(duplicate: boolean) {
    const id = crypto.randomUUID()
    let number = fields.length + 1
    while (fields.some((field) => field.name === `${number}안`)) number++

    // fields에는 편집 전 값이 남을 수 있어 복제 시점의 품목을 폼에서 읽습니다.
    const source = duplicate ? getValues(`plans.${index}.items`) : []
    const items = source.map((item, position) => ({
      ...item,
      id: crypto.randomUUID(),
      position,
    }))
    history.change(
      duplicate ? "안 복제" : "안 추가",
      () => {
        append(
          { id, name: `${number}안`, position: fields.length, items },
          { shouldFocus: false }
        )
        setIndex(fields.length)
      },
      { nextIndex: fields.length }
    )
  }

  function deletePlan() {
    if (!canDelete) return
    setDeleting(false)
    const nextIndex = Math.min(index, fields.length - 2)
    history.change(
      "안 삭제",
      () => {
        remove(index)
        for (let i = index; i < fields.length - 1; i++) {
          setValue(`plans.${i}.position`, i, { shouldDirty: true })
        }
        setIndex(nextIndex)
      },
      { nextIndex, deleted: `‘${plan.name}’ 안을 삭제했습니다.` }
    )
  }

  return (
    <QuoteChangeContext.Provider value={history.change}>
      <Card
        onBlurCapture={history.endInput}
        className="@container min-w-0 gap-0 rounded-2xl py-0 shadow-xs"
      >
        <Tabs
          className="min-w-0 gap-0"
          value={index}
          onValueChange={(value) => {
            if (typeof value === "number") setIndex(value)
          }}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 @max-lg:gap-y-2">
            <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
                <ListOrdered className="size-4.5" aria-hidden />
              </span>
              견적 내역
            </h2>
            <TabsList
              aria-label="견적안"
              activateOnFocus
              className="max-w-full flex-wrap justify-start gap-1 bg-muted group-data-horizontal/tabs:h-auto @max-lg:order-2"
            >
              {fields.map((field, i) => (
                <TabsTrigger
                  key={field.key}
                  value={i}
                  title={field.name}
                  className="h-8 min-w-14 flex-none px-3 text-muted-foreground data-active:bg-card data-active:font-semibold data-active:text-primary"
                >
                  <span className="max-w-40 truncate">{field.name}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            {!disabled && (
              <div
                role="group"
                aria-label="견적 내역 편집 기록"
                className="flex shrink-0 items-center gap-0.5 rounded-lg border bg-card p-0.5 @max-lg:ml-auto"
              >
                {(["undo", "redo"] as const).map((direction) => {
                  const Icon = direction === "undo" ? Undo2 : Redo2
                  const action = history[direction]
                  const label = quoteLabels.editor[direction]
                  const shortcut =
                    direction === "undo" ? "Ctrl+Z / ⌘Z" : "Ctrl+Y / ⇧⌘Z"
                  return (
                    <Tooltip key={direction}>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            aria-label={label}
                            aria-keyshortcuts={
                              direction === "undo"
                                ? "Control+z Meta+z"
                                : "Control+y Control+Shift+z Meta+Shift+z Meta+y"
                            }
                            size="icon-sm"
                            variant="ghost"
                            className="text-foreground hover:bg-accent hover:text-primary disabled:opacity-30 @max-2xl:size-11"
                            disabled={pending || !action}
                            onClick={() => history.move(direction)}
                          />
                        }
                      >
                        <Icon aria-hidden className="size-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        {action} {label} · {shortcut}
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </div>
            )}
            {disabled ? (
              <p className="flex items-center gap-1.5 text-[13px] break-keep text-muted-foreground @lg:ml-auto">
                <LockKeyhole aria-hidden className="size-3.5 shrink-0" />
                발행을 취소하면 견적 내역을 수정할 수 있습니다.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-1 @max-lg:order-3 @lg:ml-auto @max-sm:[&_svg]:hidden @max-sm:[&>button]:px-1.5">
                <Button
                  type="button"
                  variant="outline"
                  className="mr-1 border-primary/25 text-primary hover:bg-accent hover:text-primary"
                  onClick={() => addPlan(false)}
                >
                  <Plus aria-hidden />안 추가
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => addPlan(true)}
                >
                  <Copy aria-hidden />안 복제
                </Button>
                <RenamePlanDialog
                  name={plan.name}
                  onRename={(name) =>
                    history.change("안 이름 변경", () =>
                      update(index, { ...getValues(`plans.${index}`), name })
                    )
                  }
                />
                <AlertDialog open={deleting} onOpenChange={setDeleting}>
                  <AlertDialogTrigger
                    disabled={!canDelete}
                    render={<Button type="button" variant="ghost" />}
                  >
                    <Trash2 aria-hidden />안 삭제
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="wrap-anywhere">
                        ‘{plan.name}’을 삭제할까요?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        이 안의 품목이 모두 삭제됩니다. 이 화면에서 최근
                        10단계까지 되돌릴 수 있습니다.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>취소</AlertDialogCancel>
                      <AlertDialogAction
                        type="button"
                        variant="destructive"
                        onClick={deletePlan}
                      >
                        삭제
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
          </div>
          <TabsContent value={index} className="min-w-0">
            <ItemsTable
              key={plan.key + ":" + tableKey}
              planIndex={index}
              disabled={disabled}
            />
          </TabsContent>
        </Tabs>
      </Card>
    </QuoteChangeContext.Provider>
  )
}
