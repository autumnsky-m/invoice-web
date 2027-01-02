"use client"

import { CalendarPlus } from "lucide-react"
import { useState, useTransition } from "react"
import { useFormContext } from "react-hook-form"
import { toast } from "sonner"

import { EventDialog } from "@/components/sections/schedule/event-dialog"
import { Button } from "@/components/ui/button"
import { actionFallback } from "@/lib/action-fallback"
import { readEventMembers } from "@/lib/home-store/actions"
import type { ScheduleMember } from "@/lib/schedule/types"
import type { QuoteFormValues } from "./quote-editor"

export function AddToSchedule() {
  const { getValues } = useFormContext<QuoteFormValues>()
  const [loading, start] = useTransition()
  const [draft, setDraft] = useState<{
    id: string
    title: string
    place: string
    members: ScheduleMember[]
  }>()

  function open() {
    start(async () => {
      const result = await readEventMembers().catch(
        actionFallback({ ok: false, problem: "failed" } as const)
      )
      if (!result.ok) {
        toast.error(
          result.problem === "failed" || result.problem === "unavailable"
            ? "일정을 열 수 없습니다. 연결을 확인하고 다시 시도해 주세요."
            : "일정을 추가하려면 먼저 웹 계정에 연결해 주세요."
        )
        return
      }
      const [title, place] = getValues(["title", "venue"])
      setDraft({
        id: crypto.randomUUID(),
        title,
        place,
        members: result.members,
      })
    })
  }
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="gap-1 px-2 font-semibold text-primary hover:bg-accent hover:text-primary"
        onClick={open}
        disabled={loading}
      >
        <CalendarPlus aria-hidden />
        일정에 추가
      </Button>
      {draft && (
        <EventDialog
          id={draft.id}
          day=""
          initial={null}
          latest={undefined}
          preset={{ kind: "event", title: draft.title, place: draft.place }}
          members={draft.members}
          onClose={() => setDraft(undefined)}
        />
      )}
    </>
  )
}
