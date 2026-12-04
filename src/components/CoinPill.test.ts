import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CoinPill } from './CoinPill'

const text = (amount: number) =>
  renderToStaticMarkup(createElement(CoinPill, { amount })).replace(/<svg.*<\/svg>/, '')

describe('CoinPill', () => {
  it('says "0 coins" for 0', () => {
    expect(text(0)).toContain('<span>0 coins</span>')
  })
  it('says "1 coin" for 1', () => {
    expect(text(1)).toContain('<span>1 coin</span>')
  })
  it('says "130 coins" for 130', () => {
    expect(text(130)).toContain('<span>130 coins</span>')
  })
  it('never says "1 coins"', () => {
    expect(text(1)).not.toContain('1 coins')
  })
  it('uses the plural for 2, 10, 11 and 101', () => {
    for (const n of [2, 10, 11, 101]) {
      expect(text(n)).toContain(`<span>${n} coins</span>`)
    }
  })
})
