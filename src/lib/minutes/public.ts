import type { MinutesFormValues } from "@/lib/validations/minutes"

// 공개용 데이터는 허용한 필드만 새로 구성합니다. 업무 식별자와 진행 상태도 제외합니다.
// 미리보기와 Word·PDF의 목록을 같게 다듬습니다. 빈 항목은 빼고 직접 적은 글머리표는 지웁니다.
export function listItems(values: string[]) {
  return values
    .filter((value) => value.trim())
    .map((value) => value.trim().replace(/^•\s*/, ""))
}

export function publicMinutes(form: MinutesFormValues) {
  return {
    meetingDate: form.meetingDate,
    startTime: form.startTime,
    endTime: form.endTime,
    location: form.location,
    agenda: form.agenda,
    author: form.author,
    writtenOn: form.writtenOn,
    attendees: form.attendees,
    topics: form.topics,
    tasks: form.tasks.map(({ content, assignee, due }) => ({
      content,
      assignee,
      due,
    })),
    decisions: form.decisions,
    unresolved: form.unresolved,
    nextAgenda: form.nextAgenda,
    remarks: form.remarks,
  }
}

export type PublicMinutes = ReturnType<typeof publicMinutes>

// 편집기와 저장 검증 후 객체의 필드 순서가 달라도 문단과 목록의 순서만 비교합니다.
function serialize(data: PublicMinutes) {
  return JSON.stringify(data, (_, value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return value
    return Object.fromEntries(
      Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    )
  })
}

export function publicChanged(current: PublicMinutes, shared: PublicMinutes) {
  return serialize(current) !== serialize(shared)
}
