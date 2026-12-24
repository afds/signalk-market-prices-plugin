import { sanitizeSymbol } from './quote'

export interface TickerConfig {
  symbol?: string
  /** optional SignalK identifier override, alphanumeric only */
  id?: string
}

/**
 * Map each configured ticker to its SignalK path identifier.
 * Throws a descriptive Error on invalid ids or collisions, so the plugin
 * can refuse to start instead of silently merging two instruments.
 */
export function resolveKeys(tickers: TickerConfig[]): Map<string, string> {
  const keys = new Map<string, string>() // symbol -> key
  const owner = new Map<string, string>() // key -> symbol
  for (const t of tickers) {
    const symbol = t.symbol?.trim()
    if (!symbol || keys.has(symbol)) continue
    const id = t.id?.trim()
    if (id && !/^[A-Za-z0-9]+$/.test(id)) {
      throw new Error(`Invalid id "${id}" for ${symbol}: use letters and digits only`)
    }
    const key = id || sanitizeSymbol(symbol)
    if (!key) throw new Error(`Cannot derive an id from "${symbol}"; set one explicitly`)
    const other = owner.get(key)
    if (other) {
      throw new Error(`${symbol} and ${other} both map to "${key}"; give one an explicit id`)
    }
    keys.set(symbol, key)
    owner.set(key, symbol)
  }
  return keys
}
