# signalk-market-prices-plugin

[![npm version](https://img.shields.io/npm/v/signalk-market-prices-plugin.svg)](https://www.npmjs.com/package/signalk-market-prices-plugin)
[![npm downloads](https://img.shields.io/npm/dm/signalk-market-prices-plugin.svg)](https://www.npmjs.com/package/signalk-market-prices-plugin)

SignalK server plugin that publishes stock, index, FX and cryptocurrency prices.
Data comes from Yahoo Finance's public chart endpoint: **free, no API key, no signup**.

<img src="screenshots/garmin-display.jpg" alt="Garmin displays showing BTC, ETH and S&P 500 prices" width="300">

## Configuration

| Option | Default | Notes |
|---|---|---|
| Tickers (symbol, optional id) | `^GSPC` (S&P 500), `BTC-USD`, `ETH-USD`, `EURUSD=X`, `GC=F` (gold futures) | Any Yahoo Finance symbol: `MSFT`, `VOD.L`, `^GSPC`, `EURUSD=X`, `SOL-USD` |
| Poll interval (min) | 5 | Used for crypto and open stock markets. Minimum 1. |
| Closed-market interval (min) | 60 | Used for stocks with no trade in the last 30 min |

## SignalK paths

For each symbol, under `vessels.self`:

| Path | Meaning |
|---|---|
| `environment.markets.<SYMBOL>.price` | Latest price, in the quote currency |
| `environment.markets.<SYMBOL>.previousClose` | Previous close as reported by Yahoo |
| `environment.markets.<SYMBOL>.changePercent` | `(price - previousClose) / previousClose * 100` |
| `environment.markets.<SYMBOL>.currency` | Quote currency, e.g. `USD` |
| `environment.markets.<SYMBOL>.symbol` / `.name` | Raw ticker and instrument name |

`<SYMBOL>` is the SignalK identifier for the instrument. The SignalK spec defines such
identifiers as alphanumeric (`[A-Za-z0-9]+`), so by default it is the ticker upper-cased with every
other character removed: `BTC-USD` → `BTCUSD`, `^GSPC` → `GSPC`, `EURUSD=X` → `EURUSDX`, `GC=F` → `GCF`.
Set the optional **id** on a ticker to choose your own (e.g. `sp500`). The plugin refuses to start if two
tickers end up with the same identifier.

Extra values per instrument: `.symbol` (the raw ticker, e.g. `BTC-USD`) and `.name` (e.g. `Bitcoin USD`),
plus `meta` display names, so clients never need to parse the key.

Note: `environment.markets` is not part of the SignalK specification, so standard clients
will show these as custom paths.

The delta timestamp is the **market's** timestamp of the last trade, not the fetch time,
so consumers can see how stale a value is (a stock's value stays at Friday's close all weekend).

For crypto, "previous close" is the previous UTC-day close, so `changePercent` is change
since 00:00 UTC rather than a rolling 24 h figure.

## Polling and bandwidth

One small HTTPS request (a few KB) per symbol per poll. 10 symbols at 5 minutes is about
120 requests/hour, roughly 5-10 MB/day. Worth knowing on metered cellular or satellite;
raise the interval if needed. If a fetch fails the last value stays in SignalK and is retried
at the next poll. Nothing is published for a failed fetch.

## Caveats

Yahoo's endpoint is unofficial and could change or rate-limit without notice. Prices are for
curiosity only: not for trading decisions.

## Development

    npm install && npm test && npm run build
