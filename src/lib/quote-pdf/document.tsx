import "server-only"

import {
  Document,
  Image as PdfImage,
  Page,
  Text,
  View,
  renderToBuffer,
  StyleSheet,
} from "@react-pdf/renderer"

import { formatCurrency, formatDate, formatPercent } from "@/lib/format"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"
import { groupItems } from "@/lib/quote/group-items"
import { pngPrefix } from "@/lib/supplier-images"

import { family, fitFonts } from "./fonts"
import { ItemTable } from "./item-table"

type Plan = CustomerQuote["plans"][number]
type Props = { quote: CustomerQuote; plan: Plan }

const styles = StyleSheet.create({
  page: {
    fontFamily: family,
    fontSize: 9.5,
    lineHeight: 1.4,
    color: "#17243c",
    padding: "34 34 50",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { color: "#5b687e", fontSize: 8.5 },
  title: { fontSize: 25, fontWeight: 700, lineHeight: 1.2, letterSpacing: 1 },
  badge: {
    fontSize: 9,
    color: "#9a420f",
    backgroundColor: "#fff1dc",
    padding: "4 8",
    borderRadius: 4,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 13,
    marginBottom: 18,
    padding: "11 14",
    backgroundColor: "#f0f1ff",
    borderRadius: 6,
    color: "#433da2",
  },
  amount: { fontWeight: 700, fontSize: 18, lineHeight: 1.25 },
  summary: { flexDirection: "row", marginBottom: 18 },
  section: { fontSize: 11.5, fontWeight: 700, marginBottom: 7 },
  detail: { flexDirection: "row", alignItems: "baseline", marginBottom: 3 },
  seal: {
    position: "absolute",
    right: 0,
    top: 22,
    width: 33,
    height: 33,
    borderRadius: 17,
    border: "0.7 dashed #bdc6d5",
    color: "#8692a6",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 9,
  },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 16,
    gap: 20,
  },
  note: {
    padding: 10,
    backgroundColor: "#f6f8fc",
    borderRadius: 5,
    color: "#47566f",
    fontSize: 9,
    lineHeight: 1.55,
  },
  total: {
    marginTop: 6,
    paddingTop: 7,
    borderTop: "1.5 solid #5149ad",
    color: "#433da2",
  },
  footer: {
    position: "absolute",
    height: 20,
    bottom: 21,
    left: 34,
    right: 34,
    paddingTop: 7,
    borderTop: "0.6 solid #dce2ec",
    fontSize: 8,
    color: "#58667e",
  },
})

function Details({ rows, width }: { rows: [string, string][]; width: number }) {
  return rows
    .filter(([, value]) => value.trim())
    .map(([label, value]) => (
      <View key={label} style={styles.detail}>
        <Text style={[styles.label, { width }]}>{label}</Text>
        <Text style={{ flex: 1 }}>{value}</Text>
      </View>
    ))
}

// 저장 시 검증된 PNG의 실제 비율로 공간을 잡아 세로형 로고 옆에 빈칸이 남지 않게 합니다.
function logoSize(source: string) {
  const header = Buffer.from(
    source.slice(pngPrefix.length, pngPrefix.length + 32),
    "base64"
  )
  const width = header.readUInt32BE(16)
  const height = header.readUInt32BE(20)
  const scale = Math.min(84 / width, 30 / height)
  return { width: width * scale, height: height * scale }
}

function Overview({ quote, plan }: Props) {
  const s = quote.supplier
  const fields = labels.supplier
  return (
    <>
      <View style={[styles.row, { minHeight: 30 }]} wrap={false}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {quote.images?.logo && (
            <PdfImage
              src={quote.images.logo}
              style={logoSize(quote.images.logo)}
            />
          )}
          <Text style={styles.title}>{labels.heading}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {quote.isExpired && (
            <Text style={styles.badge}>
              {labels.status.expired} · {formatDate(quote.expiresOn)}
            </Text>
          )}
          <Text style={[styles.label, { paddingTop: 3 }]}>
            {labels.issueDate} {quote.issueDate && formatDate(quote.issueDate)}
          </Text>
        </View>
      </View>
      <View style={styles.banner}>
        <View style={{ flex: 1 }}>
          {quote.plans.length > 1 && (
            <Text style={{ fontWeight: 700, fontSize: 11, marginBottom: 3 }}>
              {plan.name}
            </Text>
          )}
          <Text>{labels.amount}</Text>
        </View>
        <Text style={[styles.amount, { maxWidth: 272, textAlign: "right" }]}>
          {formatCurrency(plan.amounts.total)}
        </Text>
      </View>
      <View style={styles.summary}>
        <View style={{ width: "50%", paddingRight: 16 }}>
          <Text style={styles.section}>{labels.eventHeading}</Text>
          <Details
            width={56}
            rows={[
              [labels.title, quote.title],
              [labels.clientName, quote.clientName],
              [labels.eventPeriod, quote.eventPeriod],
              [labels.venue, quote.venue],
              [labels.paymentTerms, quote.paymentTerms],
              [
                labels.validity,
                labels.validityText(
                  quote.validDays,
                  quote.expiresOn && formatDate(quote.expiresOn)
                ),
              ],
            ]}
          />
        </View>
        <View
          style={{
            width: "50%",
            paddingLeft: 16,
            borderLeft: "0.7 solid #dfe4ed",
          }}
        >
          <View style={[styles.row, { marginBottom: 7 }]}>
            <Text style={{ fontSize: 11.5, fontWeight: 700 }}>
              {labels.supplierHeading}
            </Text>
            <Text style={styles.label}>
              {labels.documentNumber} {quote.documentNumber}
            </Text>
          </View>
          <View style={{ minHeight: 38, paddingRight: 40 }}>
            <Details
              width={70}
              rows={[
                [fields.companyName, s.companyName],
                [fields.representative, s.representative],
              ]}
            />
          </View>
          {quote.images?.seal ? (
            <PdfImage
              src={quote.images.seal}
              style={{
                position: "absolute",
                top: 21,
                right: 0,
                width: 36,
                height: 36,
                objectFit: "contain",
              }}
            />
          ) : (
            <View style={styles.seal}>
              <Text>{labels.seal}</Text>
            </View>
          )}
          <Details
            width={70}
            rows={[
              [fields.businessNumber, s.businessNumber],
              [fields.address, s.address],
              [fields.businessType, s.businessType],
              [fields.businessItem, s.businessItem],
              [fields.phone, s.phone],
              [fields.fax, s.fax],
            ]}
          />
        </View>
      </View>
    </>
  )
}

function Totals({ quote, plan, wrap }: Props & { wrap: boolean }) {
  const { amounts } = plan
  const showFee = quote.managementRate > 0
  const { formula } = labels
  const rows: [string, string, number][] = [
    [labels.subtotal, formula.subtotal, amounts.subtotal],
  ]
  if (showFee)
    rows.push([
      labels.managementFee,
      formula.managementFee(formatPercent(quote.managementRate)),
      amounts.managementFee,
    ])
  rows.push([
    labels.profit,
    formula.profit(formatPercent(quote.profitRate), showFee),
    amounts.profit,
  ])
  return (
    <View style={styles.bottom} wrap={wrap}>
      <View style={{ flex: 1 }}>
        {quote.notice.trim() !== "" && (
          <View style={styles.note}>
            <Text style={{ fontWeight: 700, marginBottom: 4 }}>
              {labels.notice}
            </Text>
            <Text>{quote.notice}</Text>
          </View>
        )}
      </View>
      <View style={{ width: 268 }} wrap={false}>
        {rows.map(([label, description, value]) => (
          <View key={label} style={[styles.row, { marginBottom: 5 }]}>
            <Text style={{ width: 53, fontWeight: 700 }}>{label}</Text>
            <Text style={[styles.label, { flex: 1 }]}>{description}</Text>
            <Text style={{ fontWeight: 700 }}>{formatCurrency(value)}</Text>
          </View>
        ))}
        <View style={[styles.row, styles.total]}>
          <View>
            <Text style={{ fontWeight: 700, fontSize: 12 }}>
              {labels.total}{" "}
              <Text style={styles.label}>{labels.vatExcluded}</Text>
            </Text>
            <Text style={styles.label}>
              {showFee ? formula.total : formula.totalWithoutFee}
            </Text>
          </View>
          <Text style={[styles.amount, { maxWidth: 170, textAlign: "right" }]}>
            {formatCurrency(amounts.total)}
          </Text>
        </View>
      </View>
    </View>
  )
}

// 전체 쪽수는 문서 배치가 끝난 두 번째 렌더링에서 결정됩니다.
function pageCounter({
  pageNumber,
  totalPages,
}: {
  pageNumber: number
  totalPages?: number
}) {
  return (
    <Text style={{ fontSize: 8, lineHeight: 1.25 }}>
      {pageNumber} / {totalPages}
    </Text>
  )
}

// 글자를 바꾼 뒤 묶으면 이름이 같아진 구분이 합쳐지므로 원본으로 먼저 묶습니다.
export function printableQuote(quote: CustomerQuote, plan: Plan) {
  return fitFonts({ quote, plan, groups: groupItems(plan.items) })
}

export async function renderQuotePdf(source: CustomerQuote, selected: Plan) {
  const {
    value: { quote, plan, groups },
    fontFamily,
  } = await printableQuote(source, selected)
  // 여러 쪽에 걸친 안내문에는 품목표 머리글을 반복하지 않습니다.
  const longNotice =
    quote.notice.length > 240 || quote.notice.split("\n").length > 12
  const totals = <Totals quote={quote} plan={plan} wrap={longNotice} />
  return renderToBuffer(
    <Document title={labels.heading} language="ko">
      <Page size="A4" style={[styles.page, { fontFamily }]}>
        <Overview quote={quote} plan={plan} />
        <ItemTable
          groups={groups}
          amounts={plan.amounts.categorySubtotals}
          columnWidths={quote.columnWidths}
        >
          {!longNotice && totals}
        </ItemTable>
        {longNotice && totals}
        <View fixed style={[styles.row, styles.footer]}>
          <Text style={{ lineHeight: "11pt" }}>
            {labels.heading}
            {quote.documentNumber && " / " + quote.documentNumber}
          </Text>
          <View render={pageCounter} />
        </View>
      </Page>
    </Document>
  )
}
