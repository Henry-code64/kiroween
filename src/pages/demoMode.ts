import { isDemoSearch } from '../core/demo'

export const DEMO = typeof window !== 'undefined' && isDemoSearch(window.location.search)
