import { describe, it, expect } from 'vitest'
import { buildDelta, buildMetaDelta } from '../src/delta'

const quote = {
  symbol: 'BTC-USD',
  name: 'Bitcoin USD',
  currency: 'USD',
  isCrypto: true,
  price: 48626.72,
  previousClose: 47000,
  marketTime: Date.UTC(2026, 11, 24, 13, 44, 30)
}

describe('buildDelta', () => {
  it('publishes values under environment.markets.<key>', () => {
    const d = buildDelta(quote, 'BTCUSD')
    expect(d.context).toBe('vessels.self')
    const u = d.updates[0]
    expect(u.timestamp).toBe('2026-12-24T13:44:30.000Z')
    const by = Object.fromEntries(u.values.map((v) => [v.path, v.value]))
    expect(by['environment.markets.BTCUSD.price']).toBe(48626.72)
    expect(by['environment.markets.BTCUSD.previousClose']).toBe(47000)
    expect(by['environment.markets.BTCUSD.currency']).toBe('USD')
    expect(by['environment.markets.BTCUSD.symbol']).toBe('BTC-USD')
    expect(by['environment.markets.BTCUSD.name']).toBe('Bitcoin USD')
    expect(by['environment.markets.BTCUSD.changePercent']).toBeCloseTo(3.4611, 3)
  })
  it('omits optional values that are unknown', () => {
    const d = buildDelta({ ...quote, previousClose: undefined, currency: undefined, name: undefined }, 'BTCUSD')
    expect(d.updates[0].values.map((v) => v.path)).toEqual([
      'environment.markets.BTCUSD.price',
      'environment.markets.BTCUSD.symbol'
    ])
  })
  it('uses the key it is given, not the ticker', () => {
    const d = buildDelta({ ...quote, symbol: '^GSPC' }, 'sp500')
    expect(d.updates[0].values[0].path).toBe('environment.markets.sp500.price')
  })
  it('never emits a path segment outside [A-Za-z0-9]', () => {
    const d = buildDelta({ ...quote, symbol: 'EURUSD=X' }, 'EURUSDX')
    for (const v of d.updates[0].values) {
      expect(v.path.split('.').slice(0, 3).join('.')).toMatch(/^environment\.markets\.[A-Za-z0-9]+$/)
    }
  })
})

describe('buildMetaDelta', () => {
  it('gives friendly display names', () => {
    const m = buildMetaDelta(quote, 'BTCUSD').updates[0].meta
    const price = m.find((x) => x.path === 'environment.markets.BTCUSD.price')!
    expect(price.value.displayName).toBe('Bitcoin USD price')
    expect(price.value.description).toContain('BTC-USD')
  })
  it('falls back to the ticker when there is no name', () => {
    const m = buildMetaDelta({ ...quote, name: undefined }, 'BTCUSD').updates[0].meta
    expect(m[0].value.displayName).toBe('BTC-USD price')
  })
})
