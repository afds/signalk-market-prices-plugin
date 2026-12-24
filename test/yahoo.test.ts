import { describe, it, expect, vi } from 'vitest'
import { fetchQuote, chartUrl } from '../src/yahoo'

describe('fetchQuote', () => {
  it('url-encodes the symbol', () => {
    expect(chartUrl('^GSPC')).toContain('/chart/%5EGSPC?')
  })
  it('throws on HTTP error', async () => {
    const f = vi.fn(async () => new Response('nope', { status: 429 }))
    await expect(fetchQuote('AAPL', f as any)).rejects.toThrow(/429/)
  })
  it('throws on non-JSON body', async () => {
    const f = vi.fn(async () => new Response('<html>', { status: 200 }))
    await expect(fetchQuote('AAPL', f as any)).rejects.toThrow()
  })
  it('returns parsed quote', async () => {
    const body = { chart: { result: [{ meta: { symbol: 'AAPL', regularMarketPrice: 3, regularMarketTime: 1 } }] } }
    const f = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))
    expect((await fetchQuote('AAPL', f as any)).price).toBe(3)
  })
})
