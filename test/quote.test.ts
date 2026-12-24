import { describe, it, expect } from 'vitest'
import { parseChart, changePercent, isMarketClosed, sanitizeSymbol } from '../src/quote'

const chart = (meta: object) => ({ chart: { result: [{ meta }], error: null } })

describe('sanitizeSymbol', () => {
  it.each([
    ['BTC-USD', 'BTCUSD'],
    ['^GSPC', 'GSPC'],
    ['brk.b', 'BRKB'],
    ['EURUSD=X', 'EURUSDX'],
    [' aapl ', 'AAPL']
  ])('%s -> %s', (i, o) => expect(sanitizeSymbol(i)).toBe(o))
})

describe('parseChart', () => {
  it('parses a stock', () => {
    const q = parseChart(
      chart({
        symbol: 'AAPL',
        shortName: 'Apple Inc.',
        currency: 'USD',
        instrumentType: 'EQUITY',
        regularMarketPrice: 342.43,
        chartPreviousClose: 341.54,
        regularMarketTime: 1798059601
      })
    )
    expect(q).toEqual({
      symbol: 'AAPL',
      name: 'Apple Inc.',
      currency: 'USD',
      isCrypto: false,
      price: 342.43,
      previousClose: 341.54,
      marketTime: 1798059601000
    })
  })
  it('flags crypto', () => {
    const q = parseChart(
      chart({
        symbol: 'BTC-USD',
        currency: 'USD',
        instrumentType: 'CRYPTOCURRENCY',
        regularMarketPrice: 1,
        chartPreviousClose: 1,
        regularMarketTime: 1
      })
    )
    expect(q.isCrypto).toBe(true)
  })
  it('throws on API error (unknown symbol)', () => {
    expect(() =>
      parseChart({ chart: { result: null, error: { code: 'Not Found', description: 'No data found' } } })
    ).toThrow(/Not Found/)
  })
  it('throws on missing price', () => {
    expect(() => parseChart(chart({ symbol: 'X', regularMarketTime: 1 }))).toThrow(/price/)
  })
  it('throws on garbage', () => {
    expect(() => parseChart(null)).toThrow()
    expect(() => parseChart('<html>')).toThrow()
  })
  it('tolerates missing previousClose', () => {
    const q = parseChart(chart({ symbol: 'X', regularMarketPrice: 5, regularMarketTime: 1 }))
    expect(q.previousClose).toBeUndefined()
    expect(changePercent(q)).toBeUndefined()
  })
})

describe('changePercent', () => {
  it('is relative to previous close', () => {
    const p = changePercent({ price: 342.43, previousClose: 341.54 } as any)!
    expect(p).toBeCloseTo(0.2606, 3)
  })
  it('handles negative change', () => {
    expect(changePercent({ price: 90, previousClose: 100 } as any)).toBeCloseTo(-10)
  })
  it('guards zero previous close', () => {
    expect(changePercent({ price: 1, previousClose: 0 } as any)).toBeUndefined()
  })
})

describe('isMarketClosed', () => {
  const now = 1_000_000_000_000
  it('never closed for crypto', () => {
    expect(isMarketClosed({ isCrypto: true, marketTime: now - 86_400_000 } as any, now)).toBe(false)
  })
  it('open when last trade recent', () => {
    expect(isMarketClosed({ isCrypto: false, marketTime: now - 5 * 60_000 } as any, now)).toBe(false)
  })
  it('closed when last trade older than 30 min', () => {
    expect(isMarketClosed({ isCrypto: false, marketTime: now - 31 * 60_000 } as any, now)).toBe(true)
  })
})
