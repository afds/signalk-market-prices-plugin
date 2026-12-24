export interface Quote {
  symbol: string
  name?: string
  currency?: string
  isCrypto: boolean
  price: number
  previousClose?: number
  /** epoch ms of the last trade/update reported by the provider */
  marketTime: number
}

/** A stock with no trade for this long is considered to be in a closed market. */
export const CLOSED_AFTER_MS = 30 * 60_000

/**
 * Derive a SignalK identifier from a ticker. The spec defines instance
 * identifiers as alphanumeric only ([A-Za-z0-9]+), so everything else is dropped.
 */
export function sanitizeSymbol(symbol: string): string {
  return symbol.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Parse a Yahoo Finance v8 chart response; throws a descriptive Error if unusable. */
export function parseChart(json: unknown): Quote {
  const chart = (json as any)?.chart
  if (!chart) throw new Error('Unexpected response (no chart object)')
  if (chart.error) {
    throw new Error(`${chart.error.code ?? 'Error'}: ${chart.error.description ?? 'unknown'}`)
  }
  const meta = chart.result?.[0]?.meta
  if (!meta) throw new Error('Unexpected response (no result)')
  if (typeof meta.regularMarketPrice !== 'number') {
    throw new Error(`No price available for ${meta.symbol ?? 'symbol'}`)
  }
  const prev = meta.chartPreviousClose ?? meta.previousClose
  return {
    symbol: String(meta.symbol),
    name: meta.shortName ?? meta.longName ?? undefined,
    currency: typeof meta.currency === 'string' ? meta.currency : undefined,
    isCrypto: meta.instrumentType === 'CRYPTOCURRENCY',
    price: meta.regularMarketPrice,
    previousClose: typeof prev === 'number' ? prev : undefined,
    marketTime: Number(meta.regularMarketTime) * 1000
  }
}

/** Percent change of price relative to the previous close. */
export function changePercent(q: Pick<Quote, 'price' | 'previousClose'>): number | undefined {
  if (!q.previousClose) return undefined
  return ((q.price - q.previousClose) / q.previousClose) * 100
}

export function isMarketClosed(q: Quote, now: number = Date.now()): boolean {
  if (q.isCrypto) return false
  return now - q.marketTime > CLOSED_AFTER_MS
}
