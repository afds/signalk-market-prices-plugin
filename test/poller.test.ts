import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Poller } from '../src/poller'

const stock = (marketTime: number) => ({
  symbol: 'AAPL', isCrypto: false, price: 1, previousClose: 1, currency: 'USD', marketTime
})
const crypto = (marketTime: number) => ({ ...stock(marketTime), symbol: 'BTC-USD', isCrypto: true })

describe('Poller', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000_000_000 }))
  afterEach(() => vi.useRealTimers())

  const opts = { intervalMs: 5 * 60_000, closedIntervalMs: 60 * 60_000, staggerMs: 0 }

  it('polls open-market symbols at the normal interval', async () => {
    const fetchQuote = vi.fn(async () => stock(Date.now()))
    const p = new Poller(['AAPL'], fetchQuote, { onQuote: vi.fn(), onError: vi.fn() }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchQuote).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(fetchQuote).toHaveBeenCalledTimes(2)
    p.stop()
  })

  it('backs off to the closed interval when market is closed', async () => {
    const fetchQuote = vi.fn(async () => stock(Date.now() - 16 * 3600_000))
    const p = new Poller(['AAPL'], fetchQuote, { onQuote: vi.fn(), onError: vi.fn() }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(fetchQuote).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(fetchQuote).toHaveBeenCalledTimes(2)
    p.stop()
  })

  it('does not back off crypto', async () => {
    const fetchQuote = vi.fn(async () => crypto(Date.now() - 16 * 3600_000))
    const p = new Poller(['BTC-USD'], fetchQuote, { onQuote: vi.fn(), onError: vi.fn() }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(fetchQuote).toHaveBeenCalledTimes(2)
    p.stop()
  })

  it('reports errors, keeps polling, and one bad symbol does not affect others', async () => {
    const onError = vi.fn(), onQuote = vi.fn()
    const fetchQuote = vi.fn(async (s: string) => {
      if (s === 'BAD') throw new Error('boom')
      return stock(Date.now())
    })
    const p = new Poller(['BAD', 'AAPL'], fetchQuote, { onQuote, onError }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(onError).toHaveBeenCalledTimes(2)
    expect(onQuote).toHaveBeenCalledTimes(2)
    p.stop()
  })

  it('stop cancels pending polls', async () => {
    const fetchQuote = vi.fn(async () => stock(Date.now()))
    const p = new Poller(['AAPL'], fetchQuote, { onQuote: vi.fn(), onError: vi.fn() }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(0)
    p.stop()
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(fetchQuote).toHaveBeenCalledTimes(1)
  })

  it('does not publish a result that arrives after stop', async () => {
    let resolve!: (q: any) => void
    const onQuote = vi.fn()
    const fetchQuote = vi.fn(() => new Promise<any>((r) => (resolve = r)))
    const p = new Poller(['AAPL'], fetchQuote, { onQuote, onError: vi.fn() }, opts)
    p.start()
    await vi.advanceTimersByTimeAsync(0)
    p.stop()
    resolve(stock(Date.now()))
    await vi.advanceTimersByTimeAsync(0)
    expect(onQuote).not.toHaveBeenCalled()
  })
})
