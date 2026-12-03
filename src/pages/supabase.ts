/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import { readCloudConfig } from '../cloud/config'

const config = readCloudConfig(import.meta.env) // also refuses a secret key

// Null hides sign-in: not configured, or not served over http (email links cannot lead back there).
export const supabase = config && window.location.protocol.startsWith('http') ? createClient(config.url, config.publishableKey) : null
