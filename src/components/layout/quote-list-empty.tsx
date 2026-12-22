import { RotateCcw, SearchX } from "lucide-react"

import { EmptyState } from "@/components/common/empty-state"
import { QuoteIllustration } from "@/components/layout/quote-illustration"
import { Button } from "@/components/ui/button"

export function QuoteListEmpty({
  onClear,
  inProject,
}: {
  onClear?: () => void
  inProject: boolean
}) {
  const title = onClear
    ? "검색 결과가 없습니다"
    : inProject
      ? "아직 견적이 없습니다"
      : "첫 프로젝트를 시작해 보세요"

  return (
    <section
      aria-label={title}
      className="flex flex-1 flex-col justify-center overflow-clip px-5 pt-10 pb-[max(3rem,13svh)] break-keep"
    >
      <EmptyState
        className="gap-5 border-0 p-0"
        title={title}
        description={
          onClear
            ? "다른 이름이나 광고주로 검색해 보세요."
            : inProject
              ? "새 견적을 만들면 이 폴더명이 행사명에 자동으로 입력됩니다."
              : "폴더를 만들거나 행사명을 입력하고 견적을 저장해 보세요."
        }
        illustration={
          onClear ? (
            <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-primary">
              <SearchX className="size-8" aria-hidden />
            </span>
          ) : (
            <QuoteIllustration />
          )
        }
        action={
          <div className="mt-2 flex flex-wrap justify-center gap-2.5">
            {onClear && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 rounded-[10px]"
                onClick={onClear}
              >
                <RotateCcw aria-hidden />
                검색 초기화
              </Button>
            )}
          </div>
        }
      />
    </section>
  )
}
