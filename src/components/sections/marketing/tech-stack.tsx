import { Section } from "@/components/common/section"
import { Badge } from "@/components/ui/badge"

const stack = [
  {
    group: "프레임워크",
    items: ["Next.js 16 (App Router)", "React 19", "TypeScript"],
  },
  {
    group: "스타일 · UI",
    items: ["Tailwind CSS 4", "shadcn/ui (Base UI)", "lucide-react"],
  },
  {
    group: "검증된 라이브러리",
    items: [
      "next-themes",
      "react-hook-form",
      "zod",
      "TanStack Table",
      "date-fns",
      "sonner",
      "react-responsive",
      "use-local-storage-state",
      "usehooks-ts",
    ],
  },
]

/** 사용 기술 목록 */
export function TechStack() {
  return (
    <Section
      id="stack"
      title="기술 스택"
      description="직접 만들지 않고, 널리 쓰이고 검증된 도구만 골랐습니다."
    >
      <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-3">
        {stack.map(({ group, items }) => (
          <div key={group} className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">
              {group}
            </h3>
            <div className="flex flex-wrap gap-2">
              {items.map((item) => (
                <Badge key={item} variant="outline">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
