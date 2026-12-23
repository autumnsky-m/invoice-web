import { type ReactNode } from "react"
import { StyleSheet, Text, View } from "@react-pdf/renderer"

import { formatCurrency, formatNumber } from "@/lib/format"
import { groupItems } from "@/lib/quote/group-items"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"

type Plan = CustomerQuote["plans"][number]
type Item = Plan["items"][number]

const fields = labels.item
const columns = [
  [fields.name, 15, "left"],
  [fields.description, 23, "left"],
  [fields.quantity, 7, "right"],
  [fields.days, 7, "right"],
  [fields.unitPrice, 15, "right"],
  [fields.amount, 17, "right"],
  [fields.note, 16, "left"],
] as const

const styles = StyleSheet.create({
  table: { fontSize: 8.5, lineHeight: 1.38 },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  header: {
    flexDirection: "row",
    fontWeight: 700,
    color: "#304059",
    backgroundColor: "#f2f5fa",
    borderTop: "1 solid #4b46a2",
    borderBottom: "0.6 solid #d9e0ea",
  },
  column: { padding: "6 4" },
  group: {
    padding: "5 5",
    backgroundColor: "#edeefe",
    color: "#443b9d",
    fontSize: 9,
    fontWeight: 700,
  },
  row: { flexDirection: "row", borderBottom: "0.5 solid #e3e7ef" },
  subtotal: {
    flexDirection: "row",
    backgroundColor: "#f6f8fc",
    fontWeight: 700,
    borderBottom: "0.6 solid #d9e0ea",
    marginBottom: 6,
  },
})

function numeric(value: number | null, format = formatNumber) {
  return value === null ? "" : format(value)
}

function DetailRow({
  row,
  first,
  heading,
  subtotal,
}: {
  row: Item
  first: boolean
  heading?: ReactNode
  subtotal?: ReactNode
}) {
  const cells = [
    first ? row.name : "",
    row.description,
    numeric(row.quantity),
    numeric(row.days),
    numeric(row.unitPrice, formatCurrency),
    numeric(row.amount, formatCurrency) +
      (row.excluded ? "\n" + labels.excluded : ""),
    row.note,
  ]
  // 한 쪽보다 긴 내역은 여러 쪽에 걸쳐 표시하고 보통 길이의 행은 함께 넘깁니다.
  const long = [...cells, row.category].some(
    (value) => value.length > 240 || value.split("\n").length > 24
  )
  return (
    <View wrap={long}>
      {heading}
      <View style={styles.row}>
        {columns.map(([label, width, textAlign], i) => (
          <Text
            key={label}
            style={[
              styles.column,
              {
                width: width + "%",
                textAlign,
                paddingLeft: i === 6 ? 9 : 4,
                fontWeight: i === 0 || i === 5 ? 700 : 400,
              },
            ]}
          >
            {cells[i]}
          </Text>
        ))}
      </View>
      {subtotal}
    </View>
  )
}

export function ItemTable({ plan }: { plan: Plan }) {
  const groups = groupItems(plan.items)
  const amounts = plan.amounts.categorySubtotals
  return (
    <View style={styles.table}>
      <View fixed>
        <View style={styles.heading}>
          <Text style={{ fontWeight: 700, fontSize: 11.5 }}>
            {labels.itemsHeading}
          </Text>
          <Text style={{ color: "#5b687e" }}>{labels.introduction}</Text>
        </View>
        <View style={styles.header}>
          {columns.map(([label, width, textAlign]) => (
            <Text
              key={label}
              style={[
                styles.column,
                {
                  width: width + "%",
                  textAlign,
                  paddingLeft: label === fields.note ? 9 : 4,
                },
              ]}
            >
              {label}
            </Text>
          ))}
        </View>
      </View>
      {groups.flatMap(({ category, number, items }, groupIndex) => {
        const heading = (
          <Text style={styles.group} minPresenceAhead={25}>
            {number}. {category}
          </Text>
        )
        const subtotal = (
          <View style={styles.subtotal} wrap={category.length > 240}>
            <Text style={[styles.column, { width: "67%", textAlign: "right" }]}>
              {category} {labels.categorySubtotal}
            </Text>
            <Text style={[styles.column, { width: "17%", textAlign: "right" }]}>
              {formatCurrency(amounts[groupIndex].amount)}
            </Text>
          </View>
        )
        // 구분은 첫 내역, 소계는 마지막 내역과 같은 쪽에 배치합니다.
        return items.flatMap(({ rows }, i) =>
          rows.map((row, j) => (
            <DetailRow
              key={`${groupIndex}-${i}-${j}`}
              row={row}
              first={j === 0}
              heading={i === 0 && j === 0 ? heading : undefined}
              subtotal={
                i === items.length - 1 && j === rows.length - 1
                  ? subtotal
                  : undefined
              }
            />
          ))
        )
      })}
    </View>
  )
}
