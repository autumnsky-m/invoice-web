import { Skeleton } from "@/components/ui/skeleton"

/** 페이지 로딩 중 표시 화면 (Suspense 대체 UI) */
export default function Loading() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6"
      aria-busy="true"
      aria-label="불러오는 중"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  )
}
