import { describe, expect, it } from 'vitest'
import { pickSave } from './cloudSave'
import { defaultSave } from './save'

const local = { ...defaultSave(), coins: 5 }
const cloud = { ...defaultSave(), coins: 9 }
const base = { cloud, local, userId: 'a', owner: null, unsynced: false }

describe('pickSave', () => {
  it('uploads a guest save on first sign-in', () => {
    expect(pickSave({ ...base, cloud: null })).toEqual({ save: local, upload: true })
  })
  it('never copies another account’s save', () => {
    expect(pickSave({ ...base, cloud: null, owner: 'b' })).toEqual({ save: defaultSave(), upload: true })
  })
  it('loads an existing cloud save', () => {
    expect(pickSave(base)).toEqual({ save: cloud, upload: false })
    expect(pickSave({ ...base, owner: 'b', unsynced: true })).toEqual({ save: cloud, upload: false })
  })
  it('keeps this account’s unsynced progress', () => {
    expect(pickSave({ ...base, owner: 'a', unsynced: true })).toEqual({ save: local, upload: true })
  })
  it('refuses to overwrite an unreadable cloud save', () => {
    expect(pickSave({ ...base, cloud: { version: 99 } })).toBeNull()
  })
})
