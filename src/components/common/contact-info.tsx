/** TODO: 배포 전 확정된 발행자 문의처를 여기에 표시합니다(Task 025). */
export function ContactInfo({ condition }: { condition?: string }) {
  return (
    <p className="text-sm leading-6 text-balance break-keep text-muted-foreground">
      {condition && <span className="block sm:inline">{condition} </span>}
      견적서를 보내 드린 담당자에게 문의해 주세요.
    </p>
  )
}
