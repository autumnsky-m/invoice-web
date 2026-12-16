import { Link2 } from "lucide-react"

/**
 * 안내 페이지 "/" — 사이트 주소만 입력한 사람에게 받은 링크로 접속하도록 안내합니다(PRD F010).
 * 견적서 목록·검색·로그인 링크를 두지 않고, 언어를 알 수 없으므로 국문·영문을 함께 적습니다.
 * 제목(사이트명)과 noindex는 루트 레이아웃의 metadata를 그대로 씁니다.
 */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted">
        <Link2 className="size-7 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-balance">
          견적서는 받으신 링크로 열람합니다
        </h1>
        <p className="text-muted-foreground">
          Please open your quotation with the link you received.
        </p>
      </div>
      {/* TODO: 발행자 문의처(연락처) 값이 정해지면 표시 */}
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>링크를 받지 못했다면 견적서를 보내 드린 담당자에게 문의해 주세요.</p>
        <p>
          If you haven&apos;t received a link, please contact the person who
          sent you the quotation.
        </p>
      </div>
    </div>
  )
}
