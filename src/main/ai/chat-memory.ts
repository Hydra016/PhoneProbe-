// postgrest-js instead of supabase-js: supabase-js eagerly creates a realtime client that
// requires a native WebSocket, which Electron's bundled Node (v20) does not provide
import { PostgrestClient } from '@supabase/postgrest-js'
import type { ChatMessage } from './agent-chat'

type SupabaseClient = PostgrestClient

const TABLE = 'agent_messages'
const MAX_LOADED_MESSAGES = 100

interface AgentMessageRow {
  id: string
  session_id: string
  role: 'user' | 'assistant'
  content: string
  device_id: string | null
  created_at: string
}

let client: SupabaseClient | null | undefined

/**
 * Supabase-backed conversation memory. All methods degrade to no-ops when
 * SUPABASE_URL / SUPABASE_SECRET_KEY are not set or a request fails, so the
 * chat keeps working without persistence.
 */
function getClient(): SupabaseClient | null {
  if (client !== undefined) return client

  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    console.log('[ChatMemory] Supabase not configured; conversation memory disabled')
    client = null
    return client
  }

  // New-style keys (sb_secret_/sb_publishable_) are rejected as Bearer tokens; legacy JWT keys need both headers
  const headers: Record<string, string> = { apikey: key }
  if (!key.startsWith('sb_')) {
    headers.Authorization = `Bearer ${key}`
  }

  client = new PostgrestClient(`${url.replace(/\/+$/, '')}/rest/v1`, { headers })
  return client
}

export function isChatMemoryEnabled(): boolean {
  return getClient() !== null
}

export async function loadMessages(sessionId: string): Promise<ChatMessage[]> {
  const supabase = getClient()
  if (!supabase) return []

  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
    .limit(MAX_LOADED_MESSAGES)

  if (error) {
    console.error('[ChatMemory] Failed to load messages:', error.message)
    return []
  }

  return (data as AgentMessageRow[])
    .reverse()
    .map(row => ({
      id: row.id,
      role: row.role,
      content: row.content,
      timestamp: new Date(row.created_at).getTime()
    }))
}

export async function saveMessages(
  sessionId: string,
  messages: ChatMessage[],
  deviceId?: string
): Promise<void> {
  const supabase = getClient()
  if (!supabase || messages.length === 0) return

  const rows = messages
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .map(m => ({
      id: m.id,
      session_id: sessionId,
      role: m.role,
      content: m.content,
      device_id: deviceId ?? null,
      created_at: new Date(m.timestamp).toISOString()
    }))

  const { error } = await supabase.from(TABLE).upsert(rows)
  if (error) {
    console.error('[ChatMemory] Failed to save messages:', error.message)
  }
}

export async function clearMessages(sessionId: string): Promise<void> {
  const supabase = getClient()
  if (!supabase) return

  const { error } = await supabase.from(TABLE).delete().eq('session_id', sessionId)
  if (error) {
    console.error('[ChatMemory] Failed to clear messages:', error.message)
  }
}
