import { changePercent, Quote } from './quote'

type Value = { path: string; value: string | number }

export interface MarketDelta {
  context: 'vessels.self'
  updates: Array<{ timestamp: string; values: Value[] }>
}

export interface MetaDelta {
  context: 'vessels.self'
  updates: Array<{ meta: Array<{ path: string; value: Record<string, string> }> }>
}

const basePath = (key: string) => `environment.markets.${key}`

/** `key` is the SignalK identifier for this instrument (see resolveKeys). */
export function buildDelta(q: Quote, key: string): MarketDelta {
  const base = basePath(key)
  const values: Value[] = [
    { path: `${base}.price`, value: q.price },
    { path: `${base}.symbol`, value: q.symbol }
  ]
  if (q.name) values.push({ path: `${base}.name`, value: q.name })
  if (q.previousClose !== undefined) values.push({ path: `${base}.previousClose`, value: q.previousClose })
  const pct = changePercent(q)
  if (pct !== undefined) values.push({ path: `${base}.changePercent`, value: pct })
  if (q.currency) values.push({ path: `${base}.currency`, value: q.currency })
  return {
    context: 'vessels.self',
    // Use the market's own timestamp so consumers can see how stale the value is.
    updates: [{ timestamp: new Date(q.marketTime).toISOString(), values }]
  }
}

/** Display metadata so clients can show friendly labels without parsing the key. */
export function buildMetaDelta(q: Quote, key: string): MetaDelta {
  const base = basePath(key)
  const label = q.name ?? q.symbol
  const meta = (path: string, displayName: string, description: string) => ({
    path: `${base}.${path}`,
    value: { displayName, description }
  })
  return {
    context: 'vessels.self',
    updates: [
      {
        meta: [
          meta('price', `${label} price`, `Latest price of ${q.symbol}${q.currency ? ' in ' + q.currency : ''}`),
          meta('previousClose', `${label} previous close`, `Previous close of ${q.symbol}`),
          meta('changePercent', `${label} change %`, `Percent change of ${q.symbol} since the previous close`),
          meta('symbol', `${label} ticker`, 'Provider ticker symbol'),
          meta('name', `${label} name`, 'Instrument name'),
          meta('currency', `${label} currency`, 'Quote currency')
        ]
      }
    ]
  }
}
