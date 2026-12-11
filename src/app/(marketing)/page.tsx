import { Cta } from "@/components/sections/marketing/cta"
import { Features } from "@/components/sections/marketing/features"
import { Hero } from "@/components/sections/marketing/hero"
import { TechStack } from "@/components/sections/marketing/tech-stack"

/** 랜딩 페이지 "/" — 섹션을 조립만 합니다. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Features />
      <TechStack />
      <Cta />
    </>
  )
}
