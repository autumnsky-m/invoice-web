import type { Metadata } from "next"

import { Container } from "@/components/common/container"
import { PageHeader } from "@/components/common/page-header"
import { ComponentShowcase } from "@/components/sections/marketing/component-showcase"

export const metadata: Metadata = {
  title: "컴포넌트",
  description: "스타터킷에 포함된 UI 컴포넌트 모음",
}

/** UI 컴포넌트 쇼케이스 "/components" */
export default function ComponentsPage() {
  return (
    <Container className="space-y-10 py-12">
      <PageHeader
        title="컴포넌트"
        description="스타터킷에 설치된 shadcn/ui 컴포넌트입니다. 복사 버튼으로 사용 코드를 가져가세요."
      />
      <ComponentShowcase />
    </Container>
  )
}
