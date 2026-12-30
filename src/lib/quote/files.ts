// 견적과 회의록에서 공통으로 쓰는 파일명 규칙입니다.
export function safeFileName(value: string) {
  return value.toWellFormed().replace(/[/\\:*?"<>|\p{Cc}\u2028\u2029]/gu, "-")
}

// 발행본은 문서번호, 번호가 없는 작성 중 견적은 행사명을 씁니다.
export function pdfFileName(name: string, planName?: string) {
  if (!name) return "견적서.pdf"
  const suffix = planName ? "_" + planName : ""
  return safeFileName(`견적서_${name}${suffix}.pdf`)
}

export function excelFileName(title: string) {
  const name = title.trim()
  return name ? safeFileName("견적서_" + name + ".xlsx") : "견적서.xlsx"
}

export function minutesFileName(
  meetingDate: string,
  title: string,
  extension: "docx" | "pdf"
) {
  const name = ["회의록", meetingDate, title.trim()].filter(Boolean).join("_")
  return safeFileName(name + "." + extension)
}

export function excelSheetNames(names: string[]) {
  const used = new Set<string>(["history"])
  return names.map((name, index) => {
    const base =
      name
        .toWellFormed()
        .trim()
        .replace(/[:\\/?*[\]\p{Cc}]/gu, "-") || String(index + 1) + "안"
    let suffix = ""
    for (let n = 2; ; n++) {
      // 잘라 낸 뒤 끝에 남은 서로게이트와 작은따옴표도 처리합니다.
      const candidate = (
        base.slice(0, 31 - suffix.length).toWellFormed() + suffix
      ).replace(/^'|'$/g, "-")
      const key = candidate.toLowerCase()
      if (!used.has(key)) {
        used.add(key)
        return candidate
      }
      suffix = " (" + n + ")"
    }
  })
}

export function attachmentHeader(
  name: string,
  fallback: "quotation.pdf" | "quotation.xlsx" | "minutes.docx" | "minutes.pdf"
) {
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase()
  )
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

/** 주소의 탭 번호는 1부터 시작하며, 생략한 경우에만 첫 안을 선택합니다. */
export function pdfPlanIndex(params: URLSearchParams) {
  const values = params.getAll("plan")
  if (!values.length) return 0
  if (values.length !== 1 || !/^[1-9][0-9]*$/.test(values[0])) return null
  const number = Number(values[0])
  return Number.isSafeInteger(number) ? number - 1 : null
}
