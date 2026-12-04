/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import { readCloudConfig } from '../cloud/config'
import { DEMO } from './demoMode'

const config = readCloudConfig(import.meta.env) // also refuses a secret key

// Null hides sign-in: Demo Mode, not configured, or not served over http (email links cannot lead back there).
export const supabase = !DEMO && config && window.location.protocol.startsWith('http') ? createClient(config.url, config.publishableKey) : null
