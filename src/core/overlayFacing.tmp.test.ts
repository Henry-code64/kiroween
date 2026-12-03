import { describe, expect, it } from 'vitest'
import { faceDown, moveFacing } from './overlayFacing'

describe('moveFacing (temporary, T12 owns the real tests)', () => {
  it('maps directions', () => {
    expect(moveFacing(-5, 5, 'downRight')).toBe('downLeft')
    expect(moveFacing(5, -5, 'downLeft')).toBe('upRight')
    expect(moveFacing(5, 0, 'downLeft')).toBe('downRight')
    expect(moveFacing(0, -5, 'downLeft')).toBe('upLeft')
    expect(moveFacing(0, -5, 'upRight')).toBe('upRight')
    expect(moveFacing(0, 5, 'upRight')).toBe('downRight')
  })
  it('keeps last on tiny or bad input', () => {
    expect(moveFacing(0.001, -0.001, 'upLeft')).toBe('upLeft')
    expect(moveFacing(NaN, 5, 'upLeft')).toBe('upLeft')
    expect(moveFacing(5, Infinity, 'upLeft')).toBe('upLeft')
  })
  it('faceDown keeps side', () => {
    expect(faceDown('upRight')).toBe('downRight')
    expect(faceDown('upLeft')).toBe('downLeft')
    expect(faceDown('downLeft')).toBe('downLeft')
  })
})
