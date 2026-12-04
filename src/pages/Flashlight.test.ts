import { describe, expect, it } from 'vitest'
import { lightStrength, LIGHT_RADIUS, LIGHT_RING } from './Flashlight'

describe('lightStrength', () => {
  it('is fully lit inside the radius, including the edge', () => {
    expect(lightStrength(0, 0)).toBe(1)
    expect(lightStrength(LIGHT_RADIUS, 0)).toBe(1)
  })
  it('is half lit in the ring outside the radius', () => {
    expect(lightStrength(LIGHT_RADIUS + 1, 0)).toBe(0.5)
    expect(lightStrength(LIGHT_RADIUS + LIGHT_RING, 0)).toBe(0.5)
  })
  it('is dark beyond the ring', () => {
    expect(lightStrength(LIGHT_RADIUS + LIGHT_RING + 1, 0)).toBe(0)
  })
  it('uses distance in both axes', () => {
    expect(lightStrength(110, 110)).toBe(0.5) // 155.6px
    expect(lightStrength(100, 100)).toBe(1) // 141px
  })
})
