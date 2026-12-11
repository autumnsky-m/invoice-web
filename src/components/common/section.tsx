import { cn } from "@/lib/utils"

import { Container } from "./container"

type SectionProps = React.ComponentProps<"section"> & {
  /** 섹션 상단 제목 */
  title?: string
  /** 제목 아래 설명 */
  description?: string
  /** 안쪽 Container에 적용할 클래스 */
  containerClassName?: string
}

/** 페이지 섹션 — 상하 여백 + 제목/설명 + Container를 한 번에 제공 */
export function Section({
  title,
  description,
  className,
  containerClassName,
  children,
  ...props
}: SectionProps) {
  return (
    <section className={cn("py-16 md:py-24", className)} {...props}>
      <Container className={containerClassName}>
        {(title || description) && (
          <div className="mx-auto mb-12 max-w-2xl text-center">
            {title && (
              <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-4 text-lg text-pretty text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        )}
        {children}
      </Container>
    </section>
  )
}
