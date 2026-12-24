import { describe, it, expect } from 'vitest'
import { resolveKeys } from '../src/keys'

describe('resolveKeys', () => {
  it('derives alphanumeric keys', () => {
    const m = resolveKeys([{ symbol: 'BTC-USD' }, { symbol: '^GSPC' }, { symbol: 'EURUSD=X' }, { symbol: 'GC=F' }])
    expect([...m.values()]).toEqual(['BTCUSD', 'GSPC', 'EURUSDX', 'GCF'])
  })
  it('uses explicit id override', () => {
    expect(resolveKeys([{ symbol: '^GSPC', id: 'sp500' }]).get('^GSPC')).toBe('sp500')
  })
  it('rejects invalid explicit id', () => {
    expect(() => resolveKeys([{ symbol: 'X', id: 'a.b' }])).toThrow(/letters and digits/)
  })
  it('rejects collisions', () => {
    expect(() => resolveKeys([{ symbol: 'BRK.B' }, { symbol: 'BRKB' }])).toThrow(/both map to "BRKB"/)
  })
  it('rejects collision between explicit id and derived key (case-sensitive match)', () => {
    expect(() => resolveKeys([{ symbol: 'AAPL' }, { symbol: 'MSFT', id: 'AAPL' }])).toThrow(/both map/)
  })
  it('rejects symbols with nothing alphanumeric', () => {
    expect(() => resolveKeys([{ symbol: '^=' }])).toThrow(/Cannot derive/)
  })
  it('ignores blanks and duplicate symbols', () => {
    const m = resolveKeys([{ symbol: ' ' }, {}, { symbol: 'AAPL' }, { symbol: 'AAPL' }])
    expect([...m.keys()]).toEqual(['AAPL'])
  })
})
