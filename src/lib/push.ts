import { FunctionsHttpError } from '@supabase/supabase-js'
import { HAZARD_LABELS, LEVEL_MEANING, LEVEL_STYLES, type Hazard, type Level } from './disaster'
import { supabase } from './supabaseClient'
import type { Feedback } from './useAdminAction'

// Push alerts to residents' phones through the send-alert Edge function.
// request_push (called by the function as the signed-in caller) decides who
// may send (commanders only) and how often (once per 30 seconds system-wide),
// and writes the PUSH_REQUESTED audit row. The limits below mirror it.

export const PUSH_TITLE_MAX = 60
export const PUSH_BODY_MAX = 200

export interface PushText {
  title: string
  body: string
}

/** Fire marker alerts never carry coordinates: the app's map shows where. */
export const FIRE_PUSH: PushText = { title: 'Fire reported', body: 'Fire reported. Open the app for the map.' }

/** "Typhoon warning" plus the message, or what the level asks of residents when there is none. */
export function disasterPushText(hazard: Hazard, level: Level, message: string | null): PushText {
  return {
    title: clip(`${HAZARD_LABELS[hazard]} ${LEVEL_STYLES[level].label.toLowerCase()}`, PUSH_TITLE_MAX),
    body: clip(message?.trim() || LEVEL_MEANING[level], PUSH_BODY_MAX),
  }
}

/** Why this text cannot be sent, or null when it can. Same rules as request_push. */
export function pushTextProblem({ title, body }: PushText): string | null {
  const t = title.trim()
  const b = body.trim()
  if (!t) return 'Title is required'
  if (t.length > PUSH_TITLE_MAX) return `Title must be ${PUSH_TITLE_MAX} characters or fewer`
  if (!b) return 'Body is required'
  if (b.length > PUSH_BODY_MAX) return `Body must be ${PUSH_BODY_MAX} characters or fewer`
  return null
}

/** Sends to every subscribed phone. Throws with the server's reason when it does not go out. */
export async function sendPushAlert(text: PushText): Promise<void> {
  const problem = pushTextProblem(text)
  if (problem) throw new Error(problem)
  const { error } = await supabase.functions.invoke('send-alert', {
    body: { title: text.title.trim(), body: text.body.trim() },
  })
  if (!error) return
  if (error instanceof FunctionsHttpError) {
    let reply: { error?: unknown; fcm_status?: unknown } = {}
    try {
      reply = await (error.context as Response).json()
    } catch {
      // Not JSON: fall through to the generic message.
    }
    if (typeof reply.error === 'string') throw new Error(reply.error)
    if (typeof reply.fcm_status === 'number') throw new Error(`the push service answered ${reply.fcm_status}`)
  }
  throw new Error(error.message)
}

/** How the push went, in plain words; after a saved change it starts with "State saved". */
export async function pushOutcome(text: PushText, afterSave: boolean): Promise<Feedback> {
  try {
    await sendPushAlert(text)
    return { type: 'success', message: afterSave ? 'State saved. Notification sent.' : 'Notification sent.' }
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err)
    return { type: 'error', message: afterSave ? `State saved, but the notification failed: ${reason}` : `The notification failed: ${reason}` }
  }
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}
