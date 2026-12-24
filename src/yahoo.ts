import { parseChart, Quote } from './quote'

const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart/'

export const chartUrl = (symbol: string) =>
  `${BASE}${encodeURIComponent(symbol)}?range=1d&interval=1d`

export type FetchLike = typeof fetch

export async function fetchQuote(symbol: string, f: FetchLike = fetch): Promise<Quote> {
  const res = await f(chartUrl(symbol), {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; signalk-market-prices-plugin)' },
    signal: AbortSignal.timeout(15_000)
  })
  // Yahoo returns a JSON error body for unknown symbols (HTTP 404), so try to
  // surface that message before falling back to the bare status.
  const text = await res.text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error(`HTTP ${res.status}: response was not JSON`)
  }
  if (!res.ok) {
    try {
      parseChart(json)
    } catch (e) {
      throw new Error(`HTTP ${res.status} (${(e as Error).message})`)
    }
    throw new Error(`HTTP ${res.status}`)
  }
  return parseChart(json)
}
