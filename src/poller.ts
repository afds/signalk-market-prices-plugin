import { isMarketClosed, Quote } from './quote'

export interface PollerOptions {
  intervalMs: number
  closedIntervalMs: number
  /** delay between the first fetch of consecutive symbols */
  staggerMs: number
}

export interface PollerHandlers {
  onQuote(symbol: string, q: Quote): void
  onError(symbol: string, err: Error): void
}

/** Polls each symbol independently; closed stock markets are polled less often. */
export class Poller {
  private timers = new Map<string, NodeJS.Timeout>()
  private running = false

  constructor(
    private symbols: string[],
    private fetchQuote: (symbol: string) => Promise<Quote>,
    private handlers: PollerHandlers,
    private opts: PollerOptions
  ) {}

  start(): void {
    this.running = true
    this.symbols.forEach((s, i) => this.schedule(s, i * this.opts.staggerMs))
  }

  stop(): void {
    this.running = false
    this.timers.forEach(clearTimeout)
    this.timers.clear()
  }

  private schedule(symbol: string, delay: number): void {
    if (!this.running) return
    this.timers.set(symbol, setTimeout(() => void this.poll(symbol), delay))
  }

  private async poll(symbol: string): Promise<void> {
    let next = this.opts.intervalMs
    try {
      const q = await this.fetchQuote(symbol)
      if (!this.running) return
      this.handlers.onQuote(symbol, q)
      if (isMarketClosed(q)) next = this.opts.closedIntervalMs
    } catch (e) {
      if (!this.running) return
      this.handlers.onError(symbol, e instanceof Error ? e : new Error(String(e)))
    }
    this.schedule(symbol, next)
  }
}
