"use client"

import { ChevronDown, Search, Users, X } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { useMemberPreview } from "@/components/providers/member-preview-provider"
import {
  AlertDialog,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  actionLabels,
  roleLabels,
  statusLabels,
  type ReviewAction,
  type MemberRole,
  canManageMembers,
  filterMembers,
  type Member,
  type MemberAction,
  type MemberStatus,
} from "@/lib/members"
import type { RoleCommand } from "@/lib/ownership"
import { cn } from "@/lib/utils"

import { MemberTable } from "./member-table"
import { RoleDialog } from "./role-dialog"
import { TransferNotice } from "./transfer-notice"

const filters = [
  "all",
  "pending",
  "approved",
  "rejected",
  "suspended",
  "withdrawn",
] as const
const explanations = {
  approve: "이 회원은 회사의 모든 견적과 공급자 정보를 관리할 수 있게 됩니다.",
  reject: "이 신청자는 회사의 견적과 공급자 정보에 접근할 수 없습니다.",
  suspend:
    "이 회원의 업무 화면 접근을 차단합니다. 작성한 견적은 그대로 유지됩니다.",
  reactivate:
    "이 회원이 다시 회사의 모든 견적과 공급자 정보를 관리할 수 있게 됩니다.",
}

export function AdminRoleBadge() {
  const { viewer } = useMemberPreview()
  return (
    <span className="rounded-md bg-accent px-2 py-1 text-sm font-semibold text-accent-foreground">
      {roleLabels[viewer.role]}
    </span>
  )
}

export function MemberDirectory() {
  const { viewer, members, review, transfer } = useMemberPreview()
  const [role, setRole] = useState<MemberRole | "all">("all")
  const [command, setCommand] = useState<RoleCommand | null>(null)
  const [filter, setFilter] = useState<MemberStatus | "all">("all")
  const [term, setTerm] = useState("")
  const [selected, setSelected] = useState<{
    member: Member
    action: ReviewAction
  } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const notice = useRef<HTMLElement>(null)
  const matching = filterMembers(members, "all", term, role)
  const filtered =
    filter === "all"
      ? matching
      : matching.filter((member) => member.status === filter)

  if (!canManageMembers(viewer)) return null

  function askRole(next: RoleCommand, button: HTMLElement) {
    trigger.current = button
    setCommand(next)
  }
  function ask(member: Member, action: MemberAction, button: HTMLElement) {
    if (
      action === "promote" ||
      action === "demote" ||
      action === "requestTransfer"
    ) {
      askRole({ action, memberId: member.id }, button)
      return
    }
    trigger.current = button
    setSelected({ member, action })
  }
  function confirm() {
    if (!selected) return
    const { member, action } = selected
    if (!review(member.id, action)) {
      setSelected(null)
      toast.error("회원 상태가 변경되었습니다. 목록을 다시 확인해 주세요.")
      return
    }
    toast.success(`${member.name} 님 · ${actionLabels[action]} 처리했습니다.`, {
      description: "화면 예시이며 실제 계정 변경이나 메일 발송은 없습니다.",
    })
    setSelected(null)
  }

  function closeRole(changed = false) {
    const showNotice =
      changed &&
      command &&
      ("transferId" in command ||
        command.action === "requestTransfer" ||
        (command.action === "demote" &&
          transfer?.status === "pending" &&
          transfer.toId === command.memberId))
    setCommand(null)
    // 처리한 행이 필터에서 사라지거나 요청 버튼이 없어지는 경우에도 다음 조작을 이어 갑니다.
    requestAnimationFrame(() => {
      if (showNotice && notice.current) {
        notice.current.focus()
        notice.current.scrollIntoView({ block: "nearest" })
      } else if (!trigger.current?.isConnected) {
        input.current?.focus()
      }
    })
  }

  function clear() {
    setTerm("")
    input.current?.focus()
  }

  return (
    <div className="flex-1 rounded-b-2xl bg-background/70 px-4 py-6 sm:p-7 lg:p-9">
      <div className="mx-auto grid max-w-6xl gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight">회원 관리</h1>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:basis-full">
            <div className="relative shrink-0">
              <select
                aria-label="회원 권한"
                value={role}
                onChange={(event) =>
                  setRole(event.target.value as MemberRole | "all")
                }
                className="h-10 cursor-pointer appearance-none rounded-[10px] border border-input/75 bg-card pr-8 pl-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="all">전체 권한</option>
                {Object.entries(roleLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden
                className="pointer-events-none absolute top-3 right-2.5 size-4 text-muted-foreground"
              />
            </div>
            <div role="search" className="relative min-w-0 flex-1 sm:max-w-80">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-3 left-3 size-4.5 text-muted-foreground"
              />
              <Input
                type="search"
                ref={input}
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !event.nativeEvent.isComposing)
                    clear()
                }}
                placeholder="이름·이메일"
                aria-label="이름 또는 이메일 검색"
                className="h-10 rounded-[10px] border-input/75 px-10 max-sm:px-8 [&::-webkit-search-cancel-button]:hidden"
              />
              {term && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="검색어 지우기"
                  className="absolute top-1 right-1"
                  onClick={clear}
                >
                  <X aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </div>
        <TransferNotice ref={notice} onAction={askRole} />
        <div
          role="group"
          aria-label="회원 상태"
          className="flex flex-wrap gap-1.5 sm:gap-2"
        >
          {filters.map((status) => {
            const count =
              status === "all"
                ? matching.length
                : matching.filter((item) => item.status === status).length
            const active = filter === status
            return (
              <Button
                key={status}
                type="button"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => setFilter(status)}
                className="h-10 gap-2 px-3.5 max-sm:px-2.5"
              >
                {status === "all" ? "전체" : statusLabels[status]}
                <span
                  className={cn(
                    "font-bold tabular-nums",
                    !active &&
                      (status === "pending"
                        ? "text-primary"
                        : "text-muted-foreground")
                  )}
                >
                  {count}
                </span>
              </Button>
            )
          })}
        </div>
        <span role="status" className="sr-only">
          {filtered.length}명 표시
        </span>
        {filtered.length ? (
          <MemberTable
            members={filtered}
            allMembers={members}
            viewer={viewer}
            transferPending={transfer?.status === "pending"}
            onAction={ask}
          />
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-4 py-16 text-center">
            <Users aria-hidden className="size-8 text-muted-foreground" />
            <h2 className="text-lg font-semibold">
              {term.trim() || role !== "all"
                ? "검색 결과가 없습니다"
                : "이 상태의 회원이 없습니다"}
            </h2>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setFilter("all")
                setRole("all")
                clear()
              }}
            >
              전체 회원 보기
            </Button>
          </div>
        )}
      </div>
      {command && (
        <RoleDialog
          command={command}
          onClose={closeRole}
          returnFocus={() =>
            trigger.current?.isConnected ? trigger.current : input.current
          }
        />
      )}
      <AlertDialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <AlertDialogContent
          className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl"
          initialFocus={cancel}
          finalFocus={() =>
            trigger.current?.isConnected ? trigger.current : input.current
          }
        >
          {selected && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-lg font-bold">
                  {actionLabels[selected.action]} 처리할까요?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-left leading-6 break-keep">
                  <span className="mb-2 block font-semibold wrap-anywhere text-foreground">
                    {selected.member.name} · {selected.member.email}
                  </span>
                  {explanations[selected.action]}
                  <span className="mt-2 block text-xs">
                    예시 데이터에만 반영되며 실제 메일은 발송되지 않습니다.
                  </span>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row justify-end">
                <AlertDialogCancel ref={cancel} size="lg">
                  취소
                </AlertDialogCancel>
                <AlertDialogAction
                  variant={
                    selected.action === "reject" ||
                    selected.action === "suspend"
                      ? "destructive"
                      : "default"
                  }
                  size="lg"
                  onClick={confirm}
                >
                  {actionLabels[selected.action]}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
