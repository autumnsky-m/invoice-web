"use client"

import { useRouter, useSearchParams } from "next/navigation"
import {
  createContext,
  useContext,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react"

import { toast } from "sonner"
import { useIsClient } from "usehooks-ts"

import { quoteDraftIds } from "@/hooks/use-quote-draft"
import { confirmLeave } from "@/hooks/use-unsaved-guard"
import {
  createQuoteAction,
  duplicateQuoteAction,
} from "@/lib/quote-store/actions"
import { normalizeProjectName } from "@/lib/quote/projects"
import type { QuoteListRow } from "@/lib/quote/types"

type PreviewState = {
  activeProject: string | undefined
  restoringProject: boolean
  openProject: (name: string) => void
  newDraft: { id: string; suggestedTitle?: string } | null
  finishDraft: (id: string) => void
  openDraft: (source?: QuoteListRow) => void
  opening: boolean
}

const PreviewContext = createContext<PreviewState | null>(null)

const projectPrefix = "quote-project:"

function rememberedProject(key: string) {
  try {
    return sessionStorage.getItem(projectPrefix + key) ?? undefined
  } catch {
    return undefined
  }
}

// 폴더 탐색과 새 견적 작성 상태만 이 탭에서 관리합니다.
export function QuotePreviewProvider({ children }: { children: ReactNode }) {
  // 주소에는 행사명 대신 현재 탭에서만 쓰는 식별자를 넣습니다.
  const [visited, setVisited] = useState(new Map<string, string>())
  const projectKey = useSearchParams().get("project")
  const isClient = useIsClient()
  const activeProject =
    projectKey && isClient
      ? (visited.get(projectKey) ?? rememberedProject(projectKey))
      : undefined
  const [newDraft, setNewDraft] = useState<PreviewState["newDraft"]>(null)
  const openingRef = useRef(false)
  const router = useRouter()
  const [opening, startTransition] = useTransition()

  function openProject(name: string) {
    const normalized = normalizeProjectName(name)
    if (!normalized) return
    const known = Array.from(visited).find(([, value]) => value === normalized)
    const key = known?.[0] ?? crypto.randomUUID()
    if (!known) {
      setVisited((previous) => new Map(previous).set(key, normalized))
      try {
        sessionStorage.setItem(projectPrefix + key, normalized)
      } catch {
        // 브라우저가 저장을 차단한 경우 새로고침 전까지 메모리로 탐색합니다.
      }
    }
    router.push(`/quotes?project=${key}`)
  }

  function finishDraft(id: string) {
    setNewDraft((draft) => (draft?.id === id ? null : draft))
  }

  function openDraft(source?: QuoteListRow) {
    // 상단과 사이드바를 연달아 눌러도 첫 요청만 보냅니다.
    if (opening || openingRef.current) return
    if (!confirmLeave()) return
    openingRef.current = true
    startTransition(async () => {
      const message = source
        ? "견적을 복제하지 못했습니다. 다시 시도해 주세요."
        : "새 견적을 만들지 못했습니다. 다시 시도해 주세요."
      try {
        const result = source
          ? await duplicateQuoteAction(source.id)
          : await createQuoteAction(quoteDraftIds())
        if (!result.ok) {
          toast.error(message)
          return
        }
        const { id } = result
        if (!source) {
          // 프로젝트 소속은 첫 임시저장에 성공할 때 결정합니다.
          setNewDraft({ id, suggestedTitle: activeProject })
        }
        router.push(`/quotes/${id}`)
      } catch {
        toast.error(message)
      } finally {
        openingRef.current = false
      }
    })
  }

  return (
    <PreviewContext
      value={{
        openDraft,
        opening,
        newDraft,
        finishDraft,
        restoringProject: projectKey !== null && !isClient,
        activeProject,
        openProject,
      }}
    >
      {children}
    </PreviewContext>
  )
}

export function useQuotePreviews() {
  const state = useContext(PreviewContext)
  if (!state) throw new Error("QuotePreviewProvider 안에서 사용해 주세요.")
  return state
}
