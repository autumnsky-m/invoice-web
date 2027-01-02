"use client"

import { ChevronDown, Search, Users, X } from "lucide-react"
import { useRef, useState, useTransition, type ReactNode } from "react"
import { actionFallback } from "@/lib/action-fallback"
import { changeMember } from "@/lib/auth/lifecycle"
import { RoleDialog, RecheckNotice } from "./role-dialog"
import { TransferNotice } from "./transfer-notice"
import { reviewMembership } from "@/lib/auth/review"
import { toast } from "sonner"

import { useAdminDirectory } from "@/components/providers/admin-provider"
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
  type MemberRole,
  type RoleAction,
  canManageMembers,
  filterMembers,
  type Member,
  type MemberAction,
  type MemberStatus,
} from "@/lib/members"
import { cn } from "@/lib/utils"

import { MemberTable } from "./member-table"

const filters = [
  "all",
  "pending",
  "approved",
  "rejected",
  "suspended",
  "withdrawn",
] as const
const explanations = {
  remove:
    "이름, 사진과 서비스 로그인 계정을 삭제합니다. 회사 문서와 문서에 기록된 이름, 공유 링크, 익명 처리 이력은 유지됩니다. 연차 기록은 이름과 함께 3년 보존합니다. 재활성화할 수 없으며 탈퇴 표시는 30일 뒤 사라집니다.",
  purge:
    "거절된 신청과 서비스 로그인 계정을 즉시 영구 삭제합니다. 이 작업은 되돌릴 수 없습니다.",
  approve:
    "이 회원은 회사의 모든 견적서와 회의록, 공급자 정보를 관리할 수 있게 됩니다.",
  reject: "신청자는 가입 상태 화면에서 거절 결과를 확인할 수 있습니다.",
  suspend:
    "이 회원의 업무 화면 접근을 차단합니다. 작성한 문서는 그대로 유지됩니다.",
  reactivate:
    "이 회원이 다시 회사의 모든 견적서와 회의록, 공급자 정보를 관리할 수 있게 됩니다.",
}

export function MemberDirectory({
  rolesOnly = false,
  adminsOnly = false,
  initialStatus = "all",
  children,
}: {
  rolesOnly?: boolean
  adminsOnly?: boolean
  initialStatus?: MemberStatus | "all"
  // 제목 아래에 둘 내용
  children?: ReactNode
}) {
  const { viewer, members, transfer, rechecked } = useAdminDirectory()
  const [roleTarget, setRoleTarget] = useState<{
    id: string
    action: RoleAction
  } | null>(null)
  const roleMember = roleTarget && members.find((m) => m.id === roleTarget.id)
  const [role, setRole] = useState<MemberRole | "all" | "admins">(
    adminsOnly ? "admins" : "all"
  )
  const [pending, start] = useTransition()
  const [filter, setFilter] = useState<MemberStatus | "all">(initialStatus)
  const [term, setTerm] = useState("")
  const [selection, setSelected] = useState<{
    id: string
    action: keyof typeof explanations
  } | null>(null)
  const target =
    selection && members.find((member) => member.id === selection.id)
  const selected =
    target && selection ? { member: target, action: selection.action } : null
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const matching = filterMembers(
    role === "admins" ? members.filter((m) => m.role !== "member") : members,
    rolesOnly ? "approved" : "all",
    term,
    role === "admins" ? "all" : role
  )
  const filtered =
    filter === "all"
      ? matching
      : matching.filter((member) => member.status === filter)

  if (!canManageMembers(viewer)) return null

  function ask(member: Member, action: MemberAction, button: HTMLElement) {
    if (
      action === "promote" ||
      action === "demote" ||
      action === "requestTransfer"
    ) {
      setRoleTarget({ id: member.id, action })
      return
    }
    trigger.current = button
    setSelected({ id: member.id, action })
  }
  function confirm() {
    if (!selected || pending) return
    const { member, action } = selected
    start(async () => {
      const result = await (
        action === "remove" || action === "purge"
          ? changeMember(action, member.id, true)
          : reviewMembership(member.id, action)
      ).catch(actionFallback("failed" as const))
      setSelected(null)
      if (result === "ok")
        toast.success(`${actionLabels[action]} 처리했습니다.`)
      else if (result === "queued")
        toast.info(
          "회원 접근을 차단했습니다. 남은 개인정보 삭제를 자동으로 재시도합니다."
        )
      else if (result === "failed")
        toast.error(
          "저장 결과를 확인하지 못했습니다. 새로고침 후 상태를 확인해 주세요."
        )
      else toast.error("회원 상태가 변경되었습니다. 목록을 다시 확인해 주세요.")
    })
  }
  function clear() {
    setTerm("")
    input.current?.focus()
  }

  return (
    <div className="min-w-0">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[26px] font-bold tracking-tight">
            {rolesOnly ? "권한 관리" : "회원 관리"}
          </h1>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:basis-full">
            <div className="relative shrink-0">
              <select
                aria-label="회원 권한"
                value={role}
                onChange={(event) => setRole(event.target.value as typeof role)}
                className="h-10 cursor-pointer appearance-none rounded-[10px] border border-input/75 bg-card pr-8 pl-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="all">전체 권한</option>
                {rolesOnly && <option value="admins">관리자 전체</option>}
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
        {children}
        {rolesOnly ? (
          <>
            <RecheckNotice rechecked={rechecked} />
            {transfer && (
              <TransferNotice
                transfer={transfer}
                verified
                rechecked={rechecked}
                partner={members.find((m) => m.id === transfer.recipient)}
              />
            )}
            <p className="text-sm leading-6 break-keep text-muted-foreground">
              관리자로 지정한 회원에게 대표 관리자 이관을 요청할 수 있습니다.
              권한 변경과 이관 요청에는 Google 본인 확인이 필요합니다.
            </p>
          </>
        ) : (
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
        )}
        <span role="status" className="sr-only">
          {filtered.length}명 표시
        </span>
        {filtered.length ? (
          <MemberTable
            rolesOnly={rolesOnly}
            members={filtered}
            allMembers={members}
            viewer={viewer}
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
      {roleTarget && roleMember && (
        <RoleDialog
          id={roleMember.id}
          name={roleMember.name + " · " + roleMember.email}
          action={roleTarget.action}
          rechecked={rechecked}
          onClose={() => setRoleTarget(null)}
        />
      )}
      <AlertDialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !pending) setSelected(null)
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
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row justify-end">
                <AlertDialogCancel ref={cancel} size="lg" disabled={pending}>
                  취소
                </AlertDialogCancel>
                <AlertDialogAction
                  variant={
                    selected.action === "reject" ||
                    ["suspend", "remove", "purge"].includes(selected.action)
                      ? "destructive"
                      : "default"
                  }
                  size="lg"
                  disabled={pending}
                  onClick={confirm}
                >
                  {pending ? "처리 중…" : actionLabels[selected.action]}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
