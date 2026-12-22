import { Unlink } from "lucide-react"

import { ContactInfo } from "@/components/common/contact-info"
import { StatusMessage } from "@/components/common/status-message"

/** 잘못된 주소와 사용할 수 없는 견적 링크를 같은 문구로 안내합니다(F009, F015). */
export function InvalidLink() {
  return (
    <StatusMessage
      icon={Unlink}
      title={
        <>
          링크가 올바르지 않거나{" "}
          <span className="inline-block">더 이상 사용할 수 없습니다</span>
        </>
      }
      description="받으신 링크가 맞는지 다시 확인해 주세요."
    >
      <ContactInfo />
    </StatusMessage>
  )
}
