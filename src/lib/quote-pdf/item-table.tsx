import { type ReactNode } from "react"
import { StyleSheet, Text, View } from "@react-pdf/renderer"

import { formatCurrency, formatNumber } from "@/lib/format"
import { groupItems } from "@/lib/quote/group-items"
import { resolveItemColumns } from "@/lib/quote/item-columns"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"

type Plan = CustomerQuote["plans"][number]
type Item = Plan["items"][number]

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
    alignItems: "center",
    textAlign: "center",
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
  row: { flexDirection: "row" },
  separator: { borderTop: "0.65 dotted #cbd3e1" },
  subtotal: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f6f8fc",
    fontWeight: 700,
    borderTop: "0.6 solid #d9e0ea",
    borderBottom: "0.6 solid #d9e0ea",
    marginBottom: 6,
  },
})

function numeric(value: number | null, format = formatNumber) {
  return value === null ? "" : format(value)
}

type Columns = ReturnType<typeof resolveItemColumns>

function DetailRow({
  columns,
  row,
  first,
  last,
  heading,
  subtotal,
}: {
  columns: Columns
  row: Item
  first: boolean
  last: boolean
  heading?: ReactNode
  subtotal?: ReactNode
}) {
  const cells = {
    name: first ? row.name : "",
    description: row.description,
    quantity: numeric(row.quantity),
    days: numeric(row.days),
    unitPrice: numeric(row.unitPrice, formatCurrency),
    amount:
      numeric(row.amount, formatCurrency) +
      (row.excluded ? "\n" + labels.excluded : ""),
    note: row.note,
  }
  // 한 쪽보다 긴 내역은 여러 쪽에 걸쳐 표시하고 보통 길이의 행은 함께 넘깁니다.
  const long = [...Object.values(cells), row.category].some(
    (value) => value.length > 240 || value.split("\n").length > 24
  )
  return (
    // 마지막 품목과 소계 뒤에 총계 영역이 들어갈 여유를 둡니다.
    <View
      style={styles.table}
      wrap={long}
      minPresenceAhead={last && !long ? 115 : 0}
    >
      {heading}
      {!heading && (
        <View
          style={[
            styles.separator,
            { marginLeft: first ? 0 : columns[0].width + "%" },
          ]}
        />
      )}
      <View
        style={[styles.row, { alignItems: long ? "flex-start" : "center" }]}
      >
        {columns.map(({ key, width, align }) => (
          <Text
            key={key}
            style={[
              styles.column,
              {
                width: width + "%",
                textAlign: align,
                paddingLeft: key === "note" ? 9 : 4,
                fontWeight: key === "name" || key === "amount" ? 700 : 400,
              },
            ]}
          >
            {cells[key]}
          </Text>
        ))}
      </View>
      {subtotal}
    </View>
  )
}

export function ItemTable({
  plan,
  columnWidths,
  children,
}: {
  plan: Plan
  columnWidths: CustomerQuote["columnWidths"]
  children: ReactNode
}) {
  const columns = resolveItemColumns(columnWidths)
  const amountIndex = columns.findIndex(({ key }) => key === "amount")
  const subtotalWidth = columns
    .slice(0, amountIndex)
    .reduce((sum, column) => sum + column.width, 0)
  const groups = groupItems(plan.items)
  const amounts = plan.amounts.categorySubtotals
  return (
    <View>
      <View fixed style={styles.table}>
        <View style={styles.heading}>
          <Text style={{ fontWeight: 700, fontSize: 11.5 }}>
            {labels.itemsHeading}
          </Text>
          <Text style={{ color: "#5b687e" }}>{labels.introduction}</Text>
        </View>
        <View style={styles.header}>
          {columns.map(({ key, width }) => (
            <Text key={key} style={[styles.column, { width: width + "%" }]}>
              {labels.item[key]}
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
            <Text
              style={[
                styles.column,
                { width: subtotalWidth + "%", textAlign: "right" },
              ]}
            >
              {category} {labels.categorySubtotal}
            </Text>
            <Text
              style={[
                styles.column,
                {
                  width: columns[amountIndex].width + "%",
                  textAlign: "right",
                },
              ]}
            >
              {formatCurrency(amounts[groupIndex].amount)}
            </Text>
          </View>
        )
        // 구분은 첫 내역, 소계는 마지막 내역과 같은 쪽에 배치합니다.
        return items.flatMap(({ rows }, i) =>
          rows.map((row, j) => {
            const lastInGroup = i === items.length - 1 && j === rows.length - 1
            return (
              <DetailRow
                key={`${groupIndex}-${i}-${j}`}
                columns={columns}
                row={row}
                first={j === 0}
                last={lastInGroup && groupIndex === groups.length - 1}
                heading={i === 0 && j === 0 ? heading : undefined}
                subtotal={lastInGroup ? subtotal : undefined}
              />
            )
          })
        )
      })}
      {children}
    </View>
  )
}
