import { ChevronDown, Ellipsis, Mail, UserRoundX } from "lucide-react"
import { useEffect, useRef } from "react"

import { GoogleMark } from "@/components/common/google-mark"
import { MemberAvatar } from "@/components/common/member-avatar"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate, formatKoreaDateTime, koreaDate } from "@/lib/format"
import { removalSchedule } from "@/lib/member-retention"
import {
  actionLabels,
  availableActions,
  eventLabels,
  getActorName,
  roleLabels,
  statusLabels,
  type Member,
  type MemberAction,
} from "@/lib/members"
import { cn } from "@/lib/utils"

import { MemberRoleBadge } from "./member-role-badge"
import { MemberText } from "./member-text"

interface MemberTableProps {
  rolesOnly: boolean
  members: Member[]
  allMembers: Member[]
  viewer: Member
  transferPending: boolean
  onAction: (member: Member, action: MemberAction, trigger: HTMLElement) => void
}

const statusStyles = {
  pending: "bg-accent text-accent-foreground",
  approved: "bg-success text-success-foreground",
  rejected: "bg-muted text-muted-foreground",
  suspended: "bg-warning text-warning-foreground",
  withdrawn: "bg-secondary text-muted-foreground",
}

function MemberDates({ member }: { member: Member }) {
  const { now } = useMemberPreview()
  const schedule = removalSchedule(member, now)
  if (!schedule)
    return member.status === "withdrawn" ? null : (
      <div className="@max-4xl:grid @max-4xl:grid-cols-[5.5rem_minmax(0,1fr)]">
        <span
          aria-hidden="true"
          className="text-[13px] text-muted-foreground @4xl:hidden"
        >
          신청일
        </span>
        <time dateTime={member.requestedAt} className="tabular-nums">
          {formatDate(member.requestedAt, "yyyy. MM. dd.")}
        </time>
      </div>
    )
  const { start, deadline, days } = schedule
  return (
    <div className="space-y-1 text-[13px] tabular-nums">
      <div className="flex flex-wrap items-center gap-x-2 @4xl:justify-center">
        <span>
          {statusLabels[member.status]}{" "}
          <time
            dateTime={new Date(start).toISOString()}
            title={formatKoreaDateTime(start)}
          >
            {formatDate(koreaDate(new Date(start)), "yyyy.MM.dd")}
          </time>
        </span>
        <span
          className={cn(
            "rounded-md px-1.5 py-0.5 text-xs font-semibold",
            days <= 7
              ? "bg-destructive/10 text-destructive"
              : "bg-muted text-muted-foreground"
          )}
        >
          {days}일 남음
        </span>
      </div>
      <p className="text-muted-foreground">
        영구 삭제 예정{" "}
        <time
          dateTime={new Date(deadline).toISOString()}
          title={formatKoreaDateTime(deadline)}
        >
          {formatDate(koreaDate(new Date(deadline)), "yyyy.MM.dd")}
        </time>
      </p>
    </div>
  )
}

function MemberProfile({ member }: { member: Member }) {
  return (
    <div className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 text-left @max-xs:gap-x-1.5 @4xl:mx-auto @4xl:w-max @4xl:min-w-[min(100%,13.5rem)]">
      <MemberAvatar
        name={member.name}
        photo={member.photo}
        className="size-9 @4xl:row-span-2 @4xl:size-10 @4xl:text-base"
      />
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 @max-xs:gap-1">
          <MemberText
            label="표시 이름"
            value={member.name}
            className="text-[15px] font-semibold"
          />
          <MemberRoleBadge role={member.role} />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="shrink-0 font-medium">가입 이름</span>
          <MemberText value={member.signupName} />
        </div>
      </div>
      <MemberText
        label="가입 이메일"
        value={member.email}
        className="text-[13px] text-muted-foreground @max-4xl:col-span-full"
      />
    </div>
  )
}

function LoginMethods({ member }: { member: Member }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1 @4xl:justify-center">
        {member.hasPassword && (
          <span className="inline-flex items-center gap-1.5">
            <Mail aria-hidden="true" className="size-4 text-muted-foreground" />
            이메일
          </span>
        )}
        {member.googleEmail && (
          <span className="inline-flex items-center gap-1.5">
            <GoogleMark className="size-4" />
            Google
          </span>
        )}
        {!member.hasPassword && !member.googleEmail && "미연결"}
      </div>
      {member.googleEmail && member.googleEmail !== member.email && (
        <MemberText
          label="연결된 Google 계정"
          value={member.googleEmail}
          className="text-[13px] text-muted-foreground"
        />
      )}
    </div>
  )
}

function MemberHistory({
  member,
  allMembers,
}: {
  member: Member
  allMembers: Member[]
}) {
  if (!member.history.length) return null

  return (
    <details className="group/history mt-1">
      <summary className="flex min-h-6 w-fit cursor-pointer list-none items-center gap-1 rounded text-[13px] font-medium text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none @max-4xl:min-h-9 @4xl:mx-auto [&::-webkit-details-marker]:hidden">
        <span className="sr-only">
          {member.status === "withdrawn" ? "탈퇴한 회원" : member.name}{" "}
        </span>
        처리 이력 {member.history.length}건
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 group-open/history:rotate-180"
        />
      </summary>
      <ol className="my-2 space-y-3 border-l-2 pl-3 text-left text-[13px] wrap-anywhere @4xl:mx-auto @4xl:w-fit @4xl:max-w-full @4xl:min-w-28">
        {member.history.map(({ action, byId, at, fromRole, toRole }, index) => (
          <li key={index}>
            <p className="font-medium">{eventLabels[action]}</p>
            {fromRole && toRole && (
              <p className="text-xs leading-5 break-keep text-accent-foreground">
                {roleLabels[fromRole]} → {roleLabels[toRole]}
              </p>
            )}
            <p className="text-muted-foreground">
              <span className="sr-only">처리자 </span>
              {getActorName(allMembers, byId)}
            </p>
            <time
              dateTime={at}
              className="text-xs text-muted-foreground tabular-nums"
            >
              {at.includes("T")
                ? formatKoreaDateTime(at)
                : formatDate(at, "yyyy.MM.dd")}
            </time>
          </li>
        ))}
      </ol>
    </details>
  )
}

function MemberControls({
  member,
  viewer,
  rolesOnly,
  transferPending,
  onAction,
}: Pick<
  MemberTableProps,
  "rolesOnly" | "viewer" | "transferPending" | "onAction"
> & {
  member: Member
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)
  if (member.id === viewer.id) {
    return (
      <span className="text-[13px] font-medium text-muted-foreground">
        본인
      </span>
    )
  }

  const actions = availableActions(member, viewer, transferPending).filter(
    (action) =>
      rolesOnly ===
      (action === "promote" ||
        action === "demote" ||
        action === "requestTransfer")
  )
  if (!actions.length) return null

  if (rolesOnly)
    return (
      <div className="flex justify-end gap-2 @4xl:justify-center">
        {actions.map((action) => (
          <Button
            key={action}
            variant={action === "demote" ? "ghost" : "outline"}
            aria-label={member.name + " " + actionLabels[action]}
            size="sm"
            className="h-9 px-2.5"
            onClick={(event) => onAction(member, action, event.currentTarget)}
          >
            {action === "requestTransfer"
              ? "이관 요청"
              : action === "demote"
                ? "해제"
                : actionLabels[action]}
          </Button>
        ))}
      </div>
    )

  const buttons = actions.filter((action) => action !== "suspend")
  return (
    <div className="flex justify-end gap-2 @4xl:justify-center">
      {buttons.map((action) => (
        <Button
          key={action}
          type="button"
          variant={action === "approve" ? "default" : "outline"}
          aria-label={`${member.name} ${actionLabels[action]}`}
          className={cn(
            "px-2.5 @max-4xl:h-10 @max-4xl:flex-1",
            (action === "remove" || action === "purge") &&
              "border-destructive/25 text-destructive hover:bg-destructive/5 hover:text-destructive"
          )}
          onClick={(event) => onAction(member, action, event.currentTarget)}
        >
          {action === "remove" ? "삭제" : actionLabels[action]}
        </Button>
      ))}
      {actions.includes("suspend") && (
        <DropdownMenu
          onOpenChange={(_, details) => {
            // 메뉴만 취소하면 트리거로, 항목을 선택하면 확인창으로 포커스를 넘깁니다.
            returnFocus.current = details.reason === "escape-key"
          }}
        >
          <DropdownMenuTrigger
            ref={triggerRef}
            aria-label={`${member.name} 관리 메뉴`}
            render={
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-9 text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground @max-4xl:size-10"
              />
            }
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-52"
            finalFocus={() => returnFocus.current}
          >
            <DropdownMenuItem
              variant="destructive"
              className="min-h-10 gap-2.5 px-2.5"
              onClick={() => {
                if (triggerRef.current)
                  onAction(member, "suspend", triggerRef.current)
              }}
            >
              <UserRoundX aria-hidden="true" />
              {actionLabels.suspend}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

// 사이드바를 제외한 실제 콘텐츠 폭에 따라 표와 카드의 배치를 전환합니다.
export function MemberTable({
  members,
  rolesOnly,
  allMembers,
  viewer,
  transferPending,
  onAction,
}: MemberTableProps) {
  // 앱 내 이동은 주소의 조각만 바꾸므로 검토할 신청 행으로 키보드 초점도 옮깁니다.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id.startsWith("applicant-")) document.getElementById(id)?.focus()
  }, [])
  return (
    <div className="@container min-w-0 overflow-clip rounded-2xl border bg-card shadow-xs">
      <Table aria-label="회원 목록" className="table-fixed @max-4xl:block">
        <TableHeader className="bg-muted/80 @max-4xl:sr-only [&_th]:h-11 [&_th]:text-center [&_th]:font-semibold [&_th]:text-muted-foreground">
          <TableRow>
            <TableHead scope="col" className="w-[27%]">
              회원 정보
            </TableHead>
            <TableHead scope="col" className="w-[21.5%]">
              로그인 수단
            </TableHead>
            <TableHead scope="col" className="w-[23.5%]">
              신청·처리일 및 이력
            </TableHead>
            <TableHead scope="col" className="w-[11%]">
              상태
            </TableHead>
            <TableHead scope="col" className="w-[17%]">
              관리
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-4xl:block @4xl:text-center">
          {members.map((member) => {
            const withdrawn = member.status === "withdrawn"
            return (
              <TableRow
                key={member.id}
                tabIndex={member.status === "pending" ? -1 : undefined}
                id={
                  member.status === "pending"
                    ? `applicant-${member.id}`
                    : undefined
                }
                className="scroll-m-6 target:bg-accent/70 focus-within:bg-accent/30 hover:bg-accent/30 focus:bg-accent/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-start @max-4xl:gap-x-3 @max-4xl:gap-y-3 @max-4xl:p-4 @max-xs:gap-x-2 @max-xs:px-3 [&_td]:min-w-0 [&_td]:whitespace-normal @max-4xl:[&_td]:p-0 @4xl:[&_td]:py-4"
              >
                <TableCell>
                  {withdrawn ? (
                    <span className="font-medium text-muted-foreground">
                      탈퇴한 회원
                    </span>
                  ) : (
                    <MemberProfile member={member} />
                  )}
                </TableCell>
                <TableCell className="@max-4xl:col-span-full @max-4xl:grid @max-4xl:grid-cols-[5.5rem_minmax(0,1fr)] @max-4xl:empty:hidden">
                  {!withdrawn && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-[13px] text-muted-foreground @4xl:hidden"
                      >
                        로그인 수단
                      </span>
                      <LoginMethods member={member} />
                    </>
                  )}
                </TableCell>
                <TableCell className="@max-4xl:col-span-full @max-4xl:empty:hidden">
                  <MemberDates member={member} />
                  <MemberHistory member={member} allMembers={allMembers} />
                </TableCell>
                <TableCell className="text-center @max-4xl:col-start-2 @max-4xl:row-start-1">
                  <Badge
                    className={cn(
                      "h-6 rounded-md px-2 font-semibold",
                      statusStyles[member.status]
                    )}
                  >
                    {statusLabels[member.status]}
                  </Badge>
                </TableCell>
                <TableCell className="@max-4xl:col-span-full @max-4xl:text-right @max-4xl:empty:hidden">
                  {!withdrawn && (
                    <MemberControls
                      member={member}
                      viewer={viewer}
                      rolesOnly={rolesOnly}
                      transferPending={transferPending}
                      onAction={onAction}
                    />
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
