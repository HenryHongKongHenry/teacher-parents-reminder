import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''

/**
 * Supports both Supabase's new `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
 * and legacy `VITE_SUPABASE_ANON_KEY`.
 */
export const SUPABASE_ANON_KEY =
  (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
  )?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  ''

export const STORAGE_BUCKET = 'school-files'

const isPlaceholderUrl =
  !SUPABASE_URL ||
  SUPABASE_URL.includes('your-project-id') ||
  !SUPABASE_URL.startsWith('http')

const isPlaceholderKey =
  !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes('your-supabase-')

export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null
