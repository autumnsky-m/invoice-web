/**
 * 대시보드 예제용 목업 데이터
 * 실제 서비스에서는 DB/API 조회 결과로 교체하세요.
 * (서버·클라이언트 결과가 같아야 하므로 Math.random 대신 고정 규칙으로 생성)
 */

export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled"

export type Order = {
  id: string
  customer: string
  email: string
  status: OrderStatus
  amount: number
  /** 주문일 (YYYY-MM-DD) */
  createdAt: string
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "결제 대기",
  paid: "결제 완료",
  shipped: "배송 중",
  cancelled: "취소",
}

const names = [
  "김민준",
  "이서연",
  "박도윤",
  "최지우",
  "정하준",
  "강서아",
  "조은우",
  "윤지안",
  "장시우",
  "임하은",
  "한유준",
  "오수아",
]
const statuses: OrderStatus[] = [
  "paid",
  "shipped",
  "pending",
  "paid",
  "cancelled",
  "shipped",
]

export const orders: Order[] = Array.from({ length: 48 }, (_, i) => {
  const name = names[i % names.length]
  return {
    id: `ORD-${String(1048 - i).padStart(4, "0")}`,
    customer: name,
    email: `user${i + 1}@example.com`,
    status: statuses[(i * 7) % statuses.length],
    amount: ((i * 37_919) % 480_000) + 12_000,
    // 2026-12-07 기준으로 하루씩 과거 날짜 (시간대 영향이 없도록 날짜만 저장)
    createdAt: new Date(Date.UTC(2026, 11, 7 - i)).toISOString().slice(0, 10),
  }
})

export const stats = {
  revenue: { value: 45_231_890, change: 20.1 },
  customers: { value: 2_350, change: 18.2 },
  orders: { value: 12_234, change: -4.3 },
  conversion: { value: 3.24, change: 0.8 },
}
