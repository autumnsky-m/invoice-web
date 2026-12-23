"use client"

import { Search, Users, X } from "lucide-react"
import { useRef, useState } from "react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { teamRows, type TeamProfile } from "@/lib/team"

import { MemberRoleBadge } from "./member-role-badge"
import { MemberText } from "./member-text"

export function TeamDirectory({ teammates }: { teammates: TeamProfile[] }) {
  const { viewer } = useMemberPreview()
  const [term, setTerm] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const rows = teamRows(viewer, teammates, term)
  const total = teammates.length + 1
  function clear() {
    setTerm("")
    input.current?.focus()
  }
  return (
    <div className="flex-1 bg-background/70 px-4 py-6 sm:p-7 lg:rounded-b-2xl lg:p-9">
      <section
        aria-labelledby="team-count"
        className="mx-auto max-w-3xl overflow-hidden rounded-2xl border bg-card shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5 sm:px-7">
          <h2
            id="team-count"
            className="flex items-center gap-2 text-base font-semibold tracking-tight"
          >
            <Users aria-hidden className="size-5 text-primary" />
            전체 팀원
            <span className="font-bold text-primary tabular-nums">
              {total}명
            </span>
          </h2>
          <div role="search" className="relative w-full sm:w-64">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            />
            <Input
              ref={input}
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !event.nativeEvent.isComposing)
                  clear()
              }}
              placeholder="팀원 이름 검색"
              aria-label="팀원 이름 검색"
              className="h-10 rounded-[10px] border-input/75 px-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {term && (
              <Button
                type="button"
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
        <span role="status" className="sr-only">
          {rows.length}명 표시
        </span>
        {rows.length ? (
          <ul aria-label="팀원" className="divide-y px-5 sm:px-7">
            {rows.map(({ index, name, photo, role, isMe }) => (
              <li
                key={index}
                className="flex items-center gap-3 py-4 sm:gap-4 sm:py-5"
              >
                <MemberAvatar
                  name={name}
                  photo={photo}
                  className="size-10 text-base sm:size-11"
                />
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <MemberText
                    value={name}
                    className="text-[15px] font-semibold tracking-tight sm:text-base"
                  />
                  {isMe && (
                    <span className="shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-foreground">
                      나
                    </span>
                  )}
                </div>
                <MemberRoleBadge
                  role={role}
                  className="h-6 gap-1.5 px-2 font-semibold sm:h-7 sm:px-2.5"
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-4 px-4 py-14 text-center">
            <Search aria-hidden className="size-7 text-muted-foreground" />
            <p className="font-semibold">검색 결과가 없습니다.</p>
            <Button type="button" variant="outline" onClick={clear}>
              전체 팀원 보기
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
