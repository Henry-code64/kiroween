import { describe, expect, it } from 'vitest'
import { CAMERA_DENIED, LOST_PATH, PURSE_HAUNTED, STOPPED_EARLY, isUnknownPath } from './funnyText'

describe('funny texts', () => {
  it('match the requirements exactly', () => {
    expect(CAMERA_DENIED).toBe("The slime can't see you. It has decided to trust you. Don't make it regret that.")
    expect(PURSE_HAUNTED).toBe('Your purse is haunted by… nothing.')
    expect(STOPPED_EARLY).toBe('The slime will remember this.')
    expect(LOST_PATH).toBe('You wandered into the graveyard.')
  })
})

describe('isUnknownPath', () => {
  it('accepts the known pages', () => {
    expect(isUnknownPath('/', '/')).toBe(false)
    expect(isUnknownPath('/index.html', '/')).toBe(false)
    expect(isUnknownPath('/pet.html', '/')).toBe(false)
    expect(isUnknownPath('/app/', '/app/')).toBe(false)
    expect(isUnknownPath('/app/index.html', '/app/')).toBe(false)
    expect(isUnknownPath('/app/pet.html', '/app/')).toBe(false)
  })
  it('rejects anything else', () => {
    expect(isUnknownPath('/nope', '/')).toBe(true)
    expect(isUnknownPath('/shop', '/')).toBe(true)
    expect(isUnknownPath('/app/nope', '/app/')).toBe(true)
    expect(isUnknownPath('/', '/app/')).toBe(true)
  })
})
