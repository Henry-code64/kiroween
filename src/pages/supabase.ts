/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Null hides sign-in: not configured, or not served over http (email links cannot lead back there).
export const supabase = url && key && window.location.protocol.startsWith('http') ? createClient(url, key) : null
