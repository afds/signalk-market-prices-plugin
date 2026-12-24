import { Plugin, ServerAPI } from '@signalk/server-api'
import { buildDelta, buildMetaDelta } from './delta'
import { resolveKeys, TickerConfig } from './keys'
import { Poller } from './poller'
import { Quote } from './quote'
import { fetchQuote } from './yahoo'

interface Options {
  tickers?: TickerConfig[]
  intervalMinutes?: number
  closedMarketIntervalMinutes?: number
}

const DEFAULT_TICKERS = [
  { symbol: '^GSPC' }, // S&P 500
  { symbol: 'BTC-USD' },
  { symbol: 'ETH-USD' },
  { symbol: 'EURUSD=X' }, // EUR/USD
  { symbol: 'GC=F' } // Gold futures
]

const CONFIG_SCHEMA = {
  type: 'object',
  properties: {
    tickers: {
      type: 'array',
      title: 'Tickers',
      description:
        'Yahoo Finance symbols, e.g. AAPL, MSFT, BTC-USD, ETH-USD, EURUSD=X, ^GSPC, VOD.L',
      default: DEFAULT_TICKERS,
      items: {
        type: 'object',
        required: ['symbol'],
        properties: {
          symbol: { type: 'string', title: 'Symbol' },
          id: {
            type: 'string',
            title: 'SignalK id (optional)',
            description:
              'Path identifier, letters and digits only, e.g. sp500. Default: the symbol with other characters removed (^GSPC -> GSPC).'
          }
        }
      }
    },
    intervalMinutes: {
      type: 'number',
      title: 'Poll interval (minutes)',
      description: 'Minimum 1. Cryptocurrencies and open stock markets use this interval.',
      default: 5,
      minimum: 1
    },
    closedMarketIntervalMinutes: {
      type: 'number',
      title: 'Poll interval when market is closed (minutes)',
      description: 'Stocks with no trade for 30+ minutes are polled at this slower rate.',
      default: 60,
      minimum: 1
    }
  }
}

module.exports = (app: ServerAPI): Plugin => {
  let poller: Poller | undefined
  const lastOk = new Map<string, boolean>()
  let total = 0
  const metaSent = new Set<string>()

  const updateStatus = () => {
    const bad = [...lastOk].filter(([, ok]) => !ok).map(([s]) => s)
    if (bad.length) app.setPluginError(`Failed to fetch: ${bad.join(', ')}`)
    else app.setPluginStatus(`Tracking ${lastOk.size}/${total} symbol(s)`)
  }

  const plugin: Plugin = {
    id: 'signalk-market-prices-plugin',
    name: 'Market prices (stocks & crypto)',
    description: 'Publishes stock and cryptocurrency prices under environment.markets.*',
    schema: () => CONFIG_SCHEMA as any,

    start(options: Options) {
      let keys: Map<string, string>
      try {
        keys = resolveKeys(options.tickers ?? DEFAULT_TICKERS)
      } catch (e) {
        app.setPluginError((e as Error).message)
        return
      }
      const symbols = [...keys.keys()]
      if (!symbols.length) {
        app.setPluginStatus('No tickers configured')
        return
      }
      total = symbols.length
      const mins = (v: number | undefined, d: number) => Math.max(1, Number(v) || d)
      poller = new Poller(
        symbols,
        (s) => fetchQuote(s),
        {
          onQuote: (s: string, q: Quote) => {
            const key = keys.get(s)!
            if (!metaSent.has(s)) {
              app.handleMessage(plugin.id, buildMetaDelta(q, key) as any)
              metaSent.add(s)
            }
            app.handleMessage(plugin.id, buildDelta(q, key) as any)
            lastOk.set(s, true)
            updateStatus()
          },
          onError: (s: string, err: Error) => {
            app.error(`${s}: ${err.message}`)
            lastOk.set(s, false)
            updateStatus()
          }
        },
        {
          intervalMs: mins(options.intervalMinutes, 5) * 60_000,
          closedIntervalMs: mins(options.closedMarketIntervalMinutes, 60) * 60_000,
          staggerMs: 500
        }
      )
      app.setPluginStatus(`Starting, ${symbols.length} symbol(s)`)
      poller.start()
    },

    stop() {
      poller?.stop()
      poller = undefined
      lastOk.clear()
      metaSent.clear()
    }
  }
  return plugin
}
