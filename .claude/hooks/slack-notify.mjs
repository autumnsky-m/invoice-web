// Claude Code 훅 → Slack 알림
//
// Claude Code가 훅 입력(JSON)을 stdin으로 넘기면, 이벤트에 맞는 메시지를 만들어
// Slack Incoming Webhook으로 보냅니다.
//   - Notification(permission_prompt): 권한 요청을 기다리는 중
//   - Stop: Claude가 응답(작업)을 마침
//
// 설정값 (위에 있을수록 우선)
//   1. OS 환경 변수
//   2. 프로젝트의 .env.local
//   3. 프로젝트의 .env
//   4. ~/.claude/.env  (모든 프로젝트 공용)
//
//   SLACK_WEBHOOK_URL      (필수) Slack Incoming Webhook 주소. 없으면 아무것도 하지 않음
//   SLACK_MENTION_USER_ID  (선택) 본인 Slack 멤버 ID(U로 시작). 넣으면 @멘션해 알림창을 띄움
//
// 인자
//   --dry-run     전송하지 않고 만들어진 JSON만 출력 (점검용)
//   --scope=user  사용자 전역 설정(~/.claude/settings.json)에서 실행할 때 붙임.
//                 현재 프로젝트에 이 스크립트가 따로 등록되어 있으면 중복 전송을 막으려고 건너뜀
//
// 알림 때문에 Claude Code 작업이 막히면 안 되므로, 어떤 경우에도 종료 코드 0으로 끝냅니다.

import { Buffer } from "node:buffer"
import { existsSync, readFileSync, realpathSync } from "node:fs"
import { homedir } from "node:os"
import { basename, join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { parseEnv } from "node:util"

const SCRIPT_NAME = "slack-notify.mjs"
const REQUEST_TIMEOUT_MS = 5000
const WATCHDOG_MS = 10_000
const MAX_BODY_LENGTH = 3000 // 본문 최대 글자 수 (Slack markdown 블록 한도 12,000자)
const PREVIEW_LENGTH = 150 // 알림창 미리보기 글자 수
const SETTING_KEYS = ["SLACK_WEBHOOK_URL", "SLACK_MENTION_USER_ID"]

// 권한 요청 알림에 표시할 도구 설명
const TOOL_LABELS = {
  Bash: "터미널 명령 실행",
  PowerShell: "PowerShell 명령 실행",
  Edit: "파일 수정",
  MultiEdit: "파일 수정",
  Write: "파일 작성",
  Read: "파일 읽기",
  NotebookEdit: "노트북 수정",
  WebFetch: "웹 페이지 읽기",
  WebSearch: "웹 검색",
}

const args = process.argv.slice(2)
const isDryRun = args.includes("--dry-run")
const isUserScope = args.includes("--scope=user")

// 어떤 경우에도 프로세스가 남거나 0이 아닌 코드로 끝나지 않도록 하는 안전장치
setTimeout(() => process.exit(0), WATCHDOG_MS).unref()
process.on("uncaughtException", () => process.exit(0))

/** 비밀값(웹훅 URL)이 로그에 남지 않도록 가립니다. */
let webhookUrlForMask = ""
function maskSecret(text) {
  return webhookUrlForMask
    ? text.replaceAll(webhookUrlForMask, "[SLACK_WEBHOOK_URL]")
    : text
}

/** 파일 앞의 BOM(메모장·PowerShell이 붙이는 경우가 있음)을 제거합니다. */
function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

/** stdin 전체를 UTF-8 문자열로 읽습니다. */
async function readStdin() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return stripBom(Buffer.concat(chunks).toString("utf8"))
}

/** 값이 문자열이면 그대로, 아니면 빈 문자열로 바꿉니다. */
function toText(value) {
  return typeof value === "string" ? value : ""
}

/** Slack mrkdwn에서 특별한 의미를 갖는 문자(&, <, >)를 이스케이프합니다. */
function escapeSlack(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** 한글·이모지가 깨지지 않도록 글자 단위로 자릅니다. */
function truncate(text, maxLength) {
  const chars = Array.from(text.trim())
  return chars.length > maxLength
    ? `${chars.slice(0, maxLength).join("")}…`
    : chars.join("")
}

/** OS 환경 변수 → .env.local → .env → ~/.claude/.env 순서로 설정값을 찾습니다. */
function loadSettings(projectDir) {
  const settings = {}
  for (const key of SETTING_KEYS) {
    settings[key] = process.env[key]?.trim() || ""
  }

  const envFiles = [
    ...(projectDir
      ? [join(projectDir, ".env.local"), join(projectDir, ".env")]
      : []),
    join(homedir(), ".claude", ".env"),
  ]

  for (const file of envFiles) {
    if (SETTING_KEYS.every((key) => settings[key])) break
    let parsed
    try {
      parsed = parseEnv(stripBom(readFileSync(file, "utf8")))
    } catch {
      continue // 파일이 없거나 읽을 수 없으면 다음 후보로
    }
    for (const key of SETTING_KEYS) {
      if (!settings[key]) settings[key] = parsed[key]?.trim() || ""
    }
  }

  return settings
}

/** 경로 비교용 정규화 (Windows는 대소문자를 구분하지 않음) */
function normalizePath(path) {
  const real = realpathSync(path)
  return process.platform === "win32" ? real.toLowerCase() : real
}

/**
 * 전역 훅으로 실행됐는데 현재 프로젝트에도 같은 알림 훅이 등록되어 있으면 true.
 * 이 경우 프로젝트 훅이 알림을 보내므로 전역 훅은 건너뜁니다.
 * 판정 중 오류가 나면 false — 알림 누락보다 중복이 낫습니다.
 */
function isHandledByProjectHook(projectDir) {
  if (!projectDir) return false
  try {
    const projectScript = join(projectDir, ".claude", "hooks", SCRIPT_NAME)
    const projectSettings = join(projectDir, ".claude", "settings.json")
    if (!existsSync(projectScript) || !existsSync(projectSettings)) return false

    // 자기 자신이면(예: 홈 폴더에서 실행) 건너뛰지 않음
    const selfPath = fileURLToPath(import.meta.url)
    if (normalizePath(projectScript) === normalizePath(selfPath)) return false

    return readFileSync(projectSettings, "utf8").includes(SCRIPT_NAME)
  } catch {
    return false
  }
}

/** 도구 이름을 알기 쉬운 한국어 설명으로 바꿉니다. */
function describeTool(toolName) {
  const mcp = /^mcp__(.+?)__(.+)$/.exec(toolName)
  if (mcp) return `외부 도구(${mcp[1]})`
  return Object.hasOwn(TOOL_LABELS, toolName)
    ? `${TOOL_LABELS[toolName]}(${toolName})`
    : toolName
}

/** Claude Code가 넘겨주는 영어 권한 알림 문구를 한국어로 바꿉니다. */
function translatePermissionMessage(message) {
  const text = message.trim()

  const toolMatch = /needs your permission to use (.+?)\.?$/i.exec(text)
  if (toolMatch)
    return `${describeTool(toolMatch[1].trim())} 권한을 요청합니다.`

  if (/approval for (the |your )?plan/i.test(text)) {
    return "계획 승인을 기다리고 있습니다."
  }

  // 처음 보는 문구는 정보가 빠지지 않도록 원문을 함께 보냄
  return text
    ? `권한 확인을 기다리고 있습니다.\n원문: ${text}`
    : "권한 확인을 기다리고 있습니다."
}

/**
 * 마크다운을 글자 단위로 자릅니다.
 * 가능하면 줄 단위로 자르고, 코드 블록 중간에서 잘리면 닫아 줘 화면이 깨지지 않게 합니다.
 */
function truncateMarkdown(text, maxLength) {
  const chars = Array.from(text.trim())
  if (chars.length <= maxLength) return chars.join("")

  let cut = chars.slice(0, maxLength).join("")
  const lastNewline = cut.lastIndexOf("\n")
  if (lastNewline > cut.length / 2) cut = cut.slice(0, lastNewline)

  // 줄 전체가 코드 펜스인 줄만 셈 (한 줄에서 열고 닫는 ```a```는 제외, ~~~ 펜스는 지원 안 함)
  const fenceCount = (cut.match(/^[ \t]*```[^`\n]*$/gm) ?? []).length
  if (fenceCount % 2 === 1) cut += "\n```"

  return `${cut.trimEnd()}\n\n_…(이하 생략)_`
}

/** 알림창 미리보기용으로 마크다운 기호를 걷어낸 한 줄을 만듭니다. */
function toPlainPreview(markdown, maxLength) {
  const plain = markdown
    .replace(/```[\s\S]*?(```|$)/g, " ") // 코드 블록
    .replace(/^[ \t]*\|?[ \t]*:?-{3,}[-:| \t]*$/gm, " ") // 표 구분선·가로줄
    .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1") // [글자](주소) → 글자
    .replace(/\*\*|~~|`/g, "") // 굵게·취소선·코드 표시 (__는 파일명 등에 쓰여 남김)
    .replace(
      /^[ \t]{0,3}(#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+(\[[ xX]\][ \t]+)?|\d+\.[ \t]+)/gm,
      ""
    ) // 제목·인용·목록
    .replace(/\|/g, " ") // 표 칸
    .replace(/\s+/g, " ")
    .trim()
  return truncate(plain, maxLength)
}

const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b)

/**
 * 답변 내용 때문에 다른 사람이 멘션되지 않게 합니다.
 * - <!channel>·<!here>·<!everyone> → 평범한 @channel 글자
 * - 그 밖의 <!…>(그룹), <@…>(사용자), <#…>(채널) → '<' 뒤에 보이지 않는 공백을 넣어 멘션 문법을 끊음
 */
function neutralizeMentions(text) {
  return text
    .replace(/<!(channel|here|everyone)[^>]*>/gi, "@$1")
    .replace(/<(?=[!@#])/g, `<${ZERO_WIDTH_SPACE}`)
}

/**
 * 훅 입력으로 Slack 메시지를 만듭니다.
 * - payload: 제목(section·mrkdwn) + 본문(markdown 블록 — 표준 마크다운을 Slack이 그대로 렌더링)
 * - fallbackPayload: Slack이 블록을 거절할 때 다시 보낼 기본 text 형식
 */
function buildMessages(input, projectDir, mentionId) {
  const project = escapeSlack(basename(projectDir || "") || "Claude Code")
  const event = toText(input.hook_event_name)

  let icon
  let title
  let body

  if (
    event === "Notification" &&
    input.notification_type === "permission_prompt"
  ) {
    icon = "🔐"
    title = "권한 요청"
    body = translatePermissionMessage(toText(input.message))
  } else if (event === "Stop") {
    icon = "✅"
    title = "작업 완료"
    body = toText(input.last_assistant_message)
  } else {
    icon = "🔔"
    title = escapeSlack(truncate(toText(input.title) || event || "알림", 100))
    body = toText(input.message)
  }

  // 멤버 ID 형식(U·W로 시작하는 영문 대문자+숫자)일 때만 멘션을 붙임
  const mention =
    mentionId && /^[UW][A-Z0-9]+$/.test(mentionId) ? `<@${mentionId}> ` : ""
  const header = `${mention}${icon} *[${project}] ${title}*`

  const markdownBody = body.trim()
    ? neutralizeMentions(truncateMarkdown(body, MAX_BODY_LENGTH))
    : ""
  const preview = body.trim() ? toPlainPreview(body, PREVIEW_LENGTH) : ""

  const common = { unfurl_links: false, unfurl_media: false }

  const blocks = [{ type: "section", text: { type: "mrkdwn", text: header } }]
  if (markdownBody) blocks.push({ type: "markdown", text: markdownBody })

  return {
    payload: {
      // blocks를 쓰면 text는 데스크톱·모바일 알림창 미리보기에 쓰입니다.
      text: `${mention}${icon} [${project}] ${title}${
        preview ? ` — ${escapeSlack(preview)}` : ""
      }`,
      blocks,
      ...common,
    },
    fallbackPayload: {
      text: markdownBody ? `${header}\n${escapeSlack(markdownBody)}` : header,
      ...common,
    },
  }
}

/** Slack 웹훅으로 JSON을 보냅니다. */
function postToSlack(url, payload) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
}

async function main() {
  const raw = await readStdin()
  const input = raw.trim() ? JSON.parse(raw) : {}

  const projectDir = process.env.CLAUDE_PROJECT_DIR || toText(input.cwd)
  if (isUserScope && isHandledByProjectHook(projectDir)) return

  const settings = loadSettings(projectDir)
  webhookUrlForMask = settings.SLACK_WEBHOOK_URL

  const { payload, fallbackPayload } = buildMessages(
    input,
    projectDir,
    settings.SLACK_MENTION_USER_ID
  )

  if (isDryRun) {
    console.log(JSON.stringify(payload, null, 2))
    console.log(
      settings.SLACK_WEBHOOK_URL
        ? "(SLACK_WEBHOOK_URL 설정됨)"
        : "(SLACK_WEBHOOK_URL 없음 — 실제 실행 시 전송하지 않음)"
    )
    return
  }

  if (!settings.SLACK_WEBHOOK_URL) return // 설정하지 않았으면 조용히 종료

  // 프로젝트 .env의 값이 다른 서버 주소로 바뀌어 있으면 답변 내용이 새어 나갈 수 있으므로
  // Slack 웹훅 주소(https://hooks.slack.com/...)일 때만 전송합니다.
  const url = new URL(settings.SLACK_WEBHOOK_URL)
  if (url.protocol !== "https:" || url.hostname !== "hooks.slack.com") {
    console.error(
      "[slack-notify] SLACK_WEBHOOK_URL이 Slack 웹훅 주소(https://hooks.slack.com/...)가 아니어서 보내지 않았습니다."
    )
    return
  }

  let response = await postToSlack(url, payload)

  // 블록 형식을 거절하면(400 invalid_blocks 등) 기본 text 형식으로 한 번 더 보내 알림이 빠지지 않게 함
  if (response.status === 400) {
    console.error(
      `[slack-notify] 블록 형식 거절(${await response.text()}) — 기본 형식으로 다시 보냅니다.`
    )
    response = await postToSlack(url, fallbackPayload)
  }

  if (!response.ok) {
    console.error(
      `[slack-notify] Slack 전송 실패: ${response.status} ${await response.text()}`
    )
  }
}

try {
  await main()
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[slack-notify] 오류: ${maskSecret(message)}`)
}
