import Link from "next/link"

import { Section } from "@/components/common/section"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { buttonVariants } from "@/components/ui/button"

const faqs = [
  {
    question: "새 페이지는 어떻게 추가하나요?",
    answer:
      "src/app 아래 원하는 레이아웃 그룹 폴더((marketing), (dashboard), (auth))에 폴더와 page.tsx 파일을 만들면 됩니다.",
  },
  {
    question: "UI 컴포넌트를 더 추가할 수 있나요?",
    answer:
      "npx shadcn@latest add <컴포넌트명> 명령으로 src/components/ui 폴더에 바로 추가됩니다.",
  },
  {
    question: "메뉴는 어디서 수정하나요?",
    answer:
      "상단 메뉴는 src/config/site.ts, 사이드바 메뉴는 src/config/nav.ts 에서 수정합니다.",
  },
  {
    question: "테마 색상을 바꾸려면?",
    answer:
      "src/app/globals.css 의 :root(라이트)와 .dark(다크) 색상 변수를 수정하세요.",
  },
]

/** 자주 묻는 질문 + 하단 행동 유도 영역 */
export function Cta() {
  return (
    <>
      <Section id="faq" title="자주 묻는 질문" className="bg-muted/30">
        <Accordion className="mx-auto max-w-2xl">
          {faqs.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger>{faq.question}</AccordionTrigger>
              <AccordionContent>{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Section>

      <Section>
        <div className="flex flex-col items-center gap-6 rounded-2xl bg-primary px-6 py-16 text-center text-primary-foreground">
          <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
            지금 바로 시작해 보세요
          </h2>
          <p className="max-w-xl text-pretty opacity-80">
            대시보드와 폼 예제를 둘러보고, 필요한 부분만 남겨서 내 서비스로
            바꾸면 됩니다.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              대시보드 보기
            </Link>
            <Link
              href="/components"
              className={buttonVariants({ variant: "ghost", size: "lg" })}
            >
              컴포넌트 둘러보기
            </Link>
          </div>
        </div>
      </Section>
    </>
  )
}
