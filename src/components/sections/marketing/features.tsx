import {
  FormInput,
  LayoutTemplate,
  type LucideIcon,
  Moon,
  Search,
  Smartphone,
  Table2,
} from "lucide-react"

import { Section } from "@/components/common/section"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type Feature = {
  icon: LucideIcon
  title: string
  description: string
}

const features: Feature[] = [
  {
    icon: LayoutTemplate,
    title: "3가지 레이아웃",
    description:
      "소개용(헤더·푸터), 관리용(사이드바), 인증용(중앙 카드) 레이아웃을 제공합니다.",
  },
  {
    icon: Moon,
    title: "다크모드",
    description:
      "next-themes로 라이트·다크·시스템 테마를 깜빡임 없이 전환합니다.",
  },
  {
    icon: FormInput,
    title: "폼 검증",
    description: "react-hook-form과 zod로 타입 안전한 입력 검증을 구현합니다.",
  },
  {
    icon: Table2,
    title: "데이터 테이블",
    description: "TanStack Table로 정렬·검색·페이지 나누기를 지원합니다.",
  },
  {
    icon: Smartphone,
    title: "반응형",
    description: "모바일 메뉴와 사이드바 서랍까지 모든 화면 크기에 대응합니다.",
  },
  {
    icon: Search,
    title: "SEO 기본 설정",
    description:
      "메타데이터, Open Graph, robots.txt, sitemap.xml이 준비되어 있습니다.",
  },
]

/** 주요 기능 카드 그리드 */
export function Features() {
  return (
    <Section
      id="features"
      title="필요한 것은 모두 준비되어 있습니다"
      description="매번 반복하던 초기 설정은 끝났습니다. 서비스의 핵심 기능에만 집중하세요."
      className="bg-muted/30"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, description }) => (
          <Card key={title}>
            <CardHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </Section>
  )
}
