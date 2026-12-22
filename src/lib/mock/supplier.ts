// Phase 1 화면 확인용 가상 공급자입니다. Phase 2에서 삭제합니다.
import type { Supplier } from "@/lib/validations/quote"

export const mockSupplier: Supplier = {
  businessNumber: "000-00-00000",
  companyName: "주식회사 예시기획",
  representative: "김예시",
  address: "가상시 예시구 상상로 12, 3층",
  businessType: "서비스업",
  businessItem: "전시 및 행사 대행",
  phone: "000-0000-0000",
  fax: "",
}
