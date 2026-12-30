import type { ReactNode } from "react"
import { formatDate } from "@/lib/format"
import { meetingTime } from "@/lib/minutes/list"
import { listItems, type PublicMinutes } from "@/lib/minutes/public"
import { MeetingBody } from "./meeting-body"

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="min-w-0">
      <h2 className="mb-2.5 text-base font-bold tracking-tight @lg:text-lg">
        {label}
      </h2>
      <div className="overflow-hidden rounded-xl border">
        <table
          aria-label={label}
          className="w-full table-fixed text-left text-sm leading-6 [overflow-wrap:anywhere] whitespace-pre-wrap @lg:text-[15px] [&_td]:px-3 [&_td]:py-2.5 @lg:[&_td]:px-5 [&_th]:bg-accent/60 [&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-accent-foreground @lg:[&_th]:px-5 [&_tr+tr]:border-t"
        >
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <th scope="row" className="w-[5.75rem] break-keep @lg:w-35">
        {label}
      </th>
      <td>{children}</td>
    </tr>
  )
}

function date(value: string) {
  return value ? formatDate(value, "yyyy. MM. dd.") : "[미기재]"
}

function Items({
  items,
  bullets = items.length > 1,
}: {
  items: ReactNode[]
  bullets?: boolean
}) {
  if (!items.length) return "없음"
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li
          key={i}
          className={bullets ? "ml-4 list-disc marker:text-primary" : undefined}
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

export function MinutesDocument({
  data,
  asFile = false,
}: {
  data: PublicMinutes
  // 작성 화면의 미리보기는 글머리표와 항목 이름을 Word·PDF에 맞춥니다.
  asFile?: boolean
}) {
  const time = meetingTime(data)
  const bullets = asFile || undefined
  return (
    <div className="@container grid min-w-0 gap-6">
      <Section label="기본 정보">
        <Row label="회의 일시">
          <span className="flex flex-wrap gap-x-2 tabular-nums">
            {(!asFile || data.meetingDate || !time) && (
              <span>{date(data.meetingDate)}</span>
            )}
            {time && <span>{time}</span>}
          </span>
        </Row>
        <Row label="회의 장소">{data.location.trim() || "[미기재]"}</Row>
        <Row label="회의 안건">{data.agenda.trim() || "[미기재]"}</Row>
        <Row label="참석자">
          {data.attendees.filter((name) => name.trim()).join(", ") ||
            "[미기재]"}
        </Row>
        <Row label="작성자">{data.author.trim() || "[미기재]"}</Row>
        <Row label="작성일">{date(data.writtenOn)}</Row>
      </Section>
      <Section label="회의 내용">
        <tr>
          <td>
            <div className="space-y-1 py-1">
              <MeetingBody topics={data.topics} />
            </div>
          </td>
        </tr>
      </Section>
      <Section label="회의 결과">
        <Row label="후속 업무">
          <Items
            // 업무는 문서에서 줄마다 칸이 나뉘어 글머리표를 붙이지 않습니다.
            bullets={asFile ? false : undefined}
            items={data.tasks.map((task) => (
              <span
                key={task.content}
                className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5"
              >
                <span className="min-w-0 flex-[1_1_12rem] font-medium">
                  {task.content.trim() || "[미기재]"}
                </span>
                <span className="text-sm">
                  <span className="mr-1.5 text-muted-foreground">담당자</span>
                  {task.assignee.trim() || "[미정]"}
                </span>
                <span className="text-sm">
                  <span className="mr-1.5 text-muted-foreground">
                    {asFile ? "일정" : "기한"}
                  </span>
                  {task.due.trim() || "[미정]"}
                </span>
              </span>
            ))}
          />
        </Row>
        <Row label="주요 결정사항">
          <Items
            bullets={bullets}
            items={
              asFile
                ? listItems(data.decisions)
                : data.decisions.filter((value) => value.trim())
            }
          />
        </Row>
        <Row label="미결정 사안">
          <Items
            bullets={bullets}
            items={data.unresolved
              .filter(({ issue, reason }) => issue.trim() || reason.trim())
              .map(({ issue, reason }) => (
                <span key={issue}>
                  {(asFile ? listItems([issue])[0] : issue.trim()) ||
                    "[미기재]"}
                  <span className="block text-sm text-muted-foreground">
                    {asFile ? "보류 사유  " : "보류 사유 · "}
                    {reason.trim() || "[미기재]"}
                  </span>
                </span>
              ))}
          />
        </Row>
        <Row label="다음 회의 안건">
          {asFile ? (
            <Items
              bullets
              items={listItems(data.nextAgenda.split(/\r\n?|\n/))}
            />
          ) : (
            data.nextAgenda.trim() || "없음"
          )}
        </Row>
      </Section>
      <Section label="특이사항">
        <tr>
          <td>{data.remarks.trim() || "없음"}</td>
        </tr>
      </Section>
    </div>
  )
}
