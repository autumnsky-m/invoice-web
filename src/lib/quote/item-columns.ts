// 고객용 웹과 A4 PDF의 견적 내역 표에서 같은 열 순서와 너비(%)를 사용합니다.
export const itemColumns = [
  { key: "name", width: 11, align: "left" },
  { key: "description", width: 31, align: "left" },
  { key: "quantity", width: 6, align: "center" },
  { key: "days", width: 6, align: "center" },
  { key: "unitPrice", width: 15, align: "right" },
  { key: "amount", width: 16, align: "right" },
  { key: "note", width: 15, align: "left" },
] as const
