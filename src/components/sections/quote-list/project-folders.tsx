import { FolderPlus } from "lucide-react"
import { useId, useRef, useState, type RefObject } from "react"
import { toast } from "sonner"

import { Selectable } from "@/components/common/selection-bar"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { moveProjectItem } from "@/components/sections/trash/trash-operations"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { SelectionControl } from "@/hooks/use-selection"
import { formatDate, formatNumber } from "@/lib/format"
import { createFolderAction } from "@/lib/quote-store/actions"
import { normalizeProjectName } from "@/lib/quote/projects"
import type { ProjectFolder } from "@/lib/quote/types"

import { ProjectItemMenu } from "./project-item-menu"

function FolderIcon({ empty }: { empty: boolean }) {
  const gradient = useId()
  return (
    <svg
      viewBox="0 0 52 44"
      fill="none"
      aria-hidden
      className="h-10 w-12 shrink-0 drop-shadow-[0_3px_3px_rgba(65,61,150,0.11)]"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0.25" y2="1">
          <stop stopColor="#AAA8FF" />
          <stop offset="1" stopColor="#7876DE" />
        </linearGradient>
      </defs>
      <path
        d="M3 8a5 5 0 0 1 5-5h10.3a5 5 0 0 1 3.5 1.45L25.4 8H44a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z"
        fill="#5553B6"
      />
      {!empty && (
        <>
          <rect
            x="9"
            y="10"
            width="33"
            height="20"
            rx="2.5"
            fill="#DAD9FF"
            transform="rotate(-5 25 20)"
          />
          <rect x="8" y="12.5" width="36" height="21" rx="2.5" fill="white" />
        </>
      )}
      <path
        d="M1.5 20A4 4 0 0 1 5.5 16h41a4 4 0 0 1 4 4.4l-1.7 16A5 5 0 0 1 43.85 41H8.15a5 5 0 0 1-4.97-4.6Z"
        fill={`url(#${gradient})`}
      />
      <path
        d="M33 34h9"
        stroke="white"
        strokeOpacity=".72"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ProjectFolders({
  folders,
  searchRef,
  selection,
}: {
  folders: ProjectFolder[]
  searchRef: RefObject<HTMLInputElement | null>
  selection: SelectionControl<ProjectFolder>
}) {
  return (
    <ul
      aria-label="프로젝트 폴더"
      className="grid grid-cols-1 gap-3 @min-[28rem]:grid-cols-2 @3xl:grid-cols-3 @3xl:gap-4 @min-[74rem]:grid-cols-4"
    >
      {folders.map((folder) => (
        <FolderCard
          key={folder.version ?? folder.name}
          folder={folder}
          searchRef={searchRef}
          selection={selection}
        />
      ))}
    </ul>
  )
}

function FolderCard({
  folder,
  searchRef,
  selection,
}: {
  folder: ProjectFolder
  searchRef: RefObject<HTMLInputElement | null>
  selection: SelectionControl<ProjectFolder>
}) {
  const { openProject } = useQuotePreviews()
  const descriptionId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { name, quotes, minutes, latestIssueDate } = folder
  return (
    <li className="relative min-w-0">
      <Selectable
        stretch
        selection={selection}
        item={folder}
        name={name + " 폴더"}
      >
        <button
          type="button"
          title={name}
          aria-label={name + (selection.active ? " 폴더" : " 폴더 열기")}
          aria-describedby={descriptionId}
          aria-pressed={
            selection.active ? selection.isSelected(folder) : undefined
          }
          disabled={selection.active && !selection.canSelect(folder)}
          onClick={() =>
            selection.active ? selection.toggle(folder) : openProject(name)
          }
          className="group relative flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl border bg-card p-4 pr-14 text-left shadow-xs transition outline-none hover:border-primary/50 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed aria-pressed:border-primary aria-pressed:bg-accent/40 @min-[28rem]:flex-col @min-[28rem]:items-start @min-[28rem]:gap-4 @min-[28rem]:p-5"
        >
          <FolderIcon empty={!quotes.length && !minutes.length} />
          <div className="grid min-w-0 flex-1 gap-1.5 @min-[28rem]:w-full @min-[28rem]:content-between">
            <span className="line-clamp-2 text-base leading-6 font-semibold tracking-tight wrap-anywhere break-keep group-hover:text-accent-foreground">
              {name}
            </span>
            <span
              id={descriptionId}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground tabular-nums"
            >
              <span>견적 {formatNumber(quotes.length)}건</span>
              <span>회의록 {formatNumber(minutes.length)}건</span>
              {latestIssueDate && (
                <>
                  <time
                    className="basis-full text-xs"
                    dateTime={latestIssueDate}
                  >
                    최근 작성일 {formatDate(latestIssueDate, "yyyy. MM. dd.")}
                  </time>
                </>
              )}
            </span>
          </div>
        </button>
      </Selectable>
      {/* 확인 중 문서 구성이 바뀐 폴더는 같은 건수여도 이동 대상을 다시 확인한다. */}
      <ProjectItemMenu
        key={JSON.stringify([
          folder.version,
          quotes.map((q) => q.id).sort(),
          minutes.map((m) => m.id).sort(),
        ])}
        name={name}
        folder={folder}
        triggerRef={triggerRef}
        onMove={async () => {
          const done = await moveProjectItem(folder)
          if (done) requestAnimationFrame(() => searchRef.current?.focus())
          return done
        }}
      />
    </li>
  )
}

export function NewFolderDialog({ folders }: { folders: ProjectFolder[] }) {
  const { openProject } = useQuotePreviews()
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")
  const name = normalizeProjectName(value)
  const exists = folders.some((folder) => folder.name === name)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return
        if (next) setValue("")
        setOpen(next)
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-10 font-semibold max-[408px]:px-2 max-[352px]:size-10 max-sm:gap-1 max-sm:px-2.5"
          />
        }
      >
        <FolderPlus
          aria-hidden
          className="size-[18px] min-[352px]:max-[408px]:hidden"
        />
        <span className="max-[352px]:sr-only">새 폴더</span>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] overflow-auto rounded-2xl sm:max-w-[26rem]"
      >
        <DialogHeader className="gap-2">
          <DialogTitle className="text-lg font-semibold">
            새 프로젝트 폴더
          </DialogTitle>
          <DialogDescription className="leading-6 break-keep">
            행사명이 폴더명과 같은 견적은 저장할 때 이 폴더에 모입니다.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-5"
          aria-busy={saving}
          onSubmit={async (event) => {
            event.preventDefault()
            if (!name || saving) return
            if (exists) {
              setOpen(false)
              openProject(name)
              return
            }
            setSaving(true)
            const result = await createFolderAction(name).catch(() => null)
            setSaving(false)
            if (!result?.ok) {
              toast.error("폴더를 만들지 못했습니다. 다시 시도해 주세요.")
              return
            }
            setOpen(false)
            if (!result.created) toast.info("같은 이름의 기존 폴더를 엽니다.")
            openProject(result.name)
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="folder-name">폴더명</Label>
            <Input
              id="folder-name"
              readOnly={saving}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="행사명을 입력하세요"
              aria-describedby={exists ? "existing-project" : undefined}
              autoComplete="off"
              required
            />
            {exists && (
              <p
                id="existing-project"
                role="status"
                className="rounded-lg bg-accent/70 px-3 py-2 text-sm leading-6 text-accent-foreground"
              >
                같은 이름의 프로젝트가 있습니다. 기존 폴더를 열 수 있습니다.
              </p>
            )}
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
            <Button type="submit" size="lg" disabled={!name || saving}>
              {saving ? "저장 중" : exists ? "기존 폴더 열기" : "폴더 만들기"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
