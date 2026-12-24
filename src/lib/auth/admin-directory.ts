import "server-only"

import { z } from "zod"

import { withdrawnName, type Member } from "@/lib/members"
import { createSupabaseClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/supabase/database.types"
import { getAccountState, photoUrl } from "./account"
import { requireOwner } from "./session"

type Profile =
  Database["public"]["Functions"]["member_directory"]["Returns"][number]
type EventRow = Pick<
  Database["public"]["Tables"]["member_events"]["Row"],
  | "action"
  | "actor_id"
  | "member_id"
  | "automatic"
  | "created_at"
  | "from_role"
  | "to_role"
> & { transfer_id?: string | null }
const roles = z.enum(["member", "admin", "owner"])
const states = z.enum([
  "approved",
  "pending",
  "suspended",
  "rejected",
  "withdrawn",
])
const events = z.enum([
  "apply",
  "approve",
  "reject",
  "suspend",
  "reactivate",
  "promote",
  "demote",
  "requestTransfer",
  "accepted",
  "rejected",
  "cancelled",
  "expired",
  "withdraw",
  "remove",
  "purge",
  "autoPurge",
])

export function mapDirectory(
  profiles: Profile[],
  rows: EventRow[],
  ownerId: string
) {
  const members: Member[] = profiles.map((p) => ({
    id: p.id,
    role: roles.parse(p.role),
    status: states.parse(p.status),
    name: p.name ?? withdrawnName,
    signupName: p.signup_name ?? "",
    email: p.email ?? "",
    requestedAt: p.requested_at,
    photo: photoUrl(p.photo_id),
    googleEmail: p.provider === "google" ? p.email : null,
    hasPassword: false,
    history: [],
  }))
  const byId = new Map(members.map((m) => [m.id, m]))
  const viewer = byId.get(ownerId)
  if (!viewer || viewer.role !== "owner" || viewer.status !== "approved")
    throw new Error("관리자 정보를 다시 확인해 주세요.")
  const removedHistory: Member["history"] = []
  for (const row of rows) {
    const member = row.member_id ? byId.get(row.member_id) : undefined
    const changed = row.from_role && row.from_role !== row.to_role
    const bootstrap =
      row.action === "approve" &&
      row.to_role === "owner" &&
      row.actor_id === null
    const item: Member["history"][number] = {
      action: bootstrap ? "setup" : events.parse(row.action),
      at: row.created_at,
      transferId: row.transfer_id ?? undefined,
      byId: row.actor_id ?? (row.automatic ? null : undefined),
      ...(changed
        ? {
            fromRole: roles.parse(row.from_role),
            toRole: roles.parse(row.to_role),
          }
        : {}),
    }
    if (member) member.history.push(item)
    else removedHistory.push(item)
  }
  return { members, removedHistory, viewer, now: Date.now() }
}

async function readPages<T>(
  fetch: (
    start: number,
    end: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
) {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await fetch(rows.length, rows.length + 499)
    if (error || !data) throw new Error("회원 정보를 불러올 수 없습니다.")
    rows.push(...data)
    if (data.length < 500) return rows
  }
}

export async function getAdminDirectory() {
  const owner = await requireOwner()
  const client = await createSupabaseClient()
  const [account, profiles, history] = await Promise.all([
    getAccountState(),
    readPages<Profile>((start, end) =>
      client
        .rpc("member_directory")
        .order("requested_at", { ascending: false })
        .order("id")
        .range(start, end)
    ),
    readPages<EventRow>((start, end) =>
      client
        .from("member_events")
        .select(
          "member_id,actor_id,automatic,action,created_at,from_role,to_role,transfer_id"
        )
        .order("created_at", { ascending: false })
        .order("id")
        .range(start, end)
    ),
  ])
  return {
    ...mapDirectory(profiles, history, owner.id),
    rechecked: account.rechecked,
    transfer: account.transfer?.sender ? account.transfer : null,
  }
}
