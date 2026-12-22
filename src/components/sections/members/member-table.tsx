import {
  ChevronDown,
  Crown,
  Ellipsis,
  Mail,
  ShieldCheck,
  ShieldMinus,
  ShieldPlus,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react"
import { useRef } from "react"

import { GoogleMark } from "@/components/common/google-mark"
import { MemberAvatar } from "@/components/common/member-avatar"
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
import { formatDate, formatKoreaDateTime } from "@/lib/format"
import {
  actionLabels,
  availableActions,
  eventLabels,
  getActorName,
  roleLabels,
  statusLabels,
  type Member,
  type MemberAction,
  type MemberRole,
} from "@/lib/members"
import { cn } from "@/lib/utils"

interface MemberTableProps {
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

const roleStyles: Record<MemberRole, string> = {
  owner: "bg-primary text-primary-foreground",
  admin: "bg-accent text-accent-foreground",
  member: "bg-muted text-muted-foreground",
}

const menuIcons = {
  promote: ShieldPlus,
  demote: ShieldMinus,
  requestTransfer: Crown,
  suspend: UserRoundX,
  reactivate: UserRoundCheck,
}

function MemberProfile({ member }: { member: Member }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-1">
      <MemberAvatar
        name={member.name}
        photo={member.photo}
        className="size-9 @4xl:row-span-2 @4xl:size-10 @4xl:text-base"
      />
      <div className="space-y-0.5 wrap-anywhere">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[15px] font-semibold break-keep">
            <span className="sr-only">표시 이름 </span>
            {member.name}
          </span>
          <Badge
            className={cn("h-5 rounded-md px-1.5", roleStyles[member.role])}
          >
            {member.role === "owner" && <Crown aria-hidden="true" />}
            {member.role === "admin" && <ShieldCheck aria-hidden="true" />}
            {roleLabels[member.role]}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          <span className="mr-1.5 font-medium">가입 이름</span>
          {member.signupName}
        </p>
      </div>
      <p className="text-[13px] wrap-anywhere text-muted-foreground @max-4xl:col-span-full">
        <span className="sr-only">가입 이메일 </span>
        {member.email}
      </p>
    </div>
  )
}

function LoginMethods({ member }: { member: Member }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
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
        <p className="text-[13px] wrap-anywhere text-muted-foreground">
          <span className="sr-only">연결된 Google 계정 </span>
          {member.googleEmail}
        </p>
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
      <summary className="flex min-h-6 w-fit cursor-pointer list-none items-center gap-1 rounded text-[13px] font-medium text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none @max-4xl:min-h-9 [&::-webkit-details-marker]:hidden">
        <span className="sr-only">
          {member.status === "withdrawn" ? "탈퇴한 회원" : member.name}{" "}
        </span>
        처리 이력 {member.history.length}건
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 group-open/history:rotate-180"
        />
      </summary>
      <ol className="my-2 space-y-3 border-l-2 pl-3 text-[13px] wrap-anywhere">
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
  transferPending,
  onAction,
}: Pick<MemberTableProps, "viewer" | "transferPending" | "onAction"> & {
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

  const actions = availableActions(member, viewer, transferPending)
  if (!actions.length) return null

  const buttons = actions.filter(
    (action) => action === "approve" || action === "reject"
  )
  const menu = actions.filter(
    (action) => action !== "approve" && action !== "reject"
  )

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {buttons.map((action) => (
        <Button
          key={action}
          type="button"
          variant={action === "approve" ? "default" : "outline"}
          aria-label={`${member.name} ${actionLabels[action]}`}
          className="px-3 @max-4xl:h-10 @max-4xl:flex-1"
          onClick={(event) => onAction(member, action, event.currentTarget)}
        >
          {actionLabels[action]}
        </Button>
      ))}
      {menu.length > 0 && (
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
            {menu.map((action) => {
              const Icon = menuIcons[action]
              return (
                <DropdownMenuItem
                  key={action}
                  variant={action === "suspend" ? "destructive" : "default"}
                  className="min-h-10 gap-2.5 px-2.5"
                  onClick={() => {
                    if (triggerRef.current)
                      onAction(member, action, triggerRef.current)
                  }}
                >
                  <Icon aria-hidden="true" />
                  {actionLabels[action]}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

// 사이드바를 제외한 실제 콘텐츠 폭에 따라 표와 카드의 배치를 전환합니다.
export function MemberTable({
  members,
  allMembers,
  viewer,
  transferPending,
  onAction,
}: MemberTableProps) {
  return (
    <div className="@container min-w-0 overflow-clip rounded-2xl border bg-card shadow-xs">
      <Table aria-label="회원 목록" className="table-fixed @max-4xl:block">
        <TableHeader className="bg-muted/80 @max-4xl:sr-only [&_th]:h-11 [&_th]:font-semibold [&_th]:text-muted-foreground">
          <TableRow>
            <TableHead scope="col" className="pl-5">
              회원 정보
            </TableHead>
            <TableHead scope="col" className="w-1/4">
              로그인 수단
            </TableHead>
            <TableHead scope="col" className="w-44">
              신청일 · 처리 이력
            </TableHead>
            <TableHead scope="col" className="w-28 text-center">
              상태
            </TableHead>
            <TableHead scope="col" className="w-40 pr-5 text-right">
              관리
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-4xl:block">
          {members.map((member) => {
            const withdrawn = member.status === "withdrawn"
            return (
              <TableRow
                key={member.id}
                className="focus-within:bg-accent/30 hover:bg-accent/30 @max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-start @max-4xl:gap-x-3 @max-4xl:gap-y-3 @max-4xl:p-4 [&_td]:min-w-0 [&_td]:whitespace-normal @max-4xl:[&_td]:p-0 @4xl:[&_td]:py-4"
              >
                <TableCell className="pl-5">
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
                  {!withdrawn && (
                    <div className="@max-4xl:grid @max-4xl:grid-cols-[5.5rem_minmax(0,1fr)]">
                      <span
                        aria-hidden="true"
                        className="text-[13px] text-muted-foreground @4xl:hidden"
                      >
                        신청일
                      </span>
                      <time
                        dateTime={member.requestedAt}
                        className="tabular-nums"
                      >
                        {formatDate(member.requestedAt, "yyyy. MM. dd.")}
                      </time>
                    </div>
                  )}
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
                <TableCell className="pr-5 text-right @max-4xl:col-span-full @max-4xl:empty:hidden">
                  {!withdrawn && (
                    <MemberControls
                      member={member}
                      viewer={viewer}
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
