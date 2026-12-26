// Datos de mercado PÚBLICOS: no requieren cuenta, API key ni login.

export type ExchangeId = 'binance' | 'hyperliquid';

export interface Candle {
  time: number; // apertura de la vela, en ms
  open: number;
  high: number;
  low: number;
  close: number;
}

export const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
export type Interval = (typeof INTERVALS)[number];

const INTERVAL_MS: Record<Interval, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

const BINANCE_REST = 'https://data-api.binance.vision/api/v3';
const BINANCE_WS = 'wss://data-stream.binance.vision/ws';
const HL_REST = 'https://api.hyperliquid.xyz/info';
const HL_WS = 'wss://api.hyperliquid.xyz/ws';

export const EXCHANGES: Record<ExchangeId, { name: string; symbols: string[] }> = {
  binance: { name: 'Binance (spot)', symbols: ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE'] },
  hyperliquid: { name: 'Hyperliquid (perps)', symbols: ['BTC', 'ETH', 'SOL', 'HYPE', 'XRP', 'DOGE'] },
};

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function hlInfo(body: unknown, signal?: AbortSignal) {
  return getJson(HL_REST, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

const hlCandle = (k: any): Candle => ({ time: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c });

export async function fetchCandles(
  exchange: ExchangeId,
  symbol: string,
  interval: Interval,
  signal?: AbortSignal,
): Promise<Candle[]> {
  if (exchange === 'binance') {
    const rows = await getJson(`${BINANCE_REST}/klines?symbol=${symbol}USDT&interval=${interval}&limit=500`, { signal });
    return rows.map((r: any[]) => ({ time: r[0], open: +r[1], high: +r[2], low: +r[3], close: +r[4] }));
  }
  const endTime = Date.now();
  const rows = await hlInfo(
    { type: 'candleSnapshot', req: { coin: symbol, interval, startTime: endTime - 500 * INTERVAL_MS[interval], endTime } },
    signal,
  );
  return rows.map(hlCandle);
}

/** Vela en vivo por WebSocket, con reconexión. Devuelve la función para cerrar. */
export function subscribeCandles(
  exchange: ExchangeId,
  symbol: string,
  interval: Interval,
  onCandle: (c: Candle) => void,
): () => void {
  let ws: WebSocket;
  let ping: number | undefined;
  let retry: number | undefined;
  let closed = false;

  const connect = () => {
    ws = new WebSocket(
      exchange === 'binance' ? `${BINANCE_WS}/${symbol.toLowerCase()}usdt@kline_${interval}` : HL_WS,
    );
    ws.onopen = () => {
      if (exchange !== 'hyperliquid') return;
      ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin: symbol, interval } }));
      ping = window.setInterval(() => ws.send(JSON.stringify({ method: 'ping' })), 30_000);
    };
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (exchange === 'binance') {
        const k = msg.k;
        if (k) onCandle({ time: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c });
      } else if (msg.channel === 'candle') {
        onCandle(hlCandle(msg.data));
      }
    };
    ws.onclose = () => {
      window.clearInterval(ping);
      if (!closed) retry = window.setTimeout(connect, 2000);
    };
  };

  connect();
  return () => {
    closed = true;
    window.clearInterval(ping);
    window.clearTimeout(retry);
    ws.close();
  };
}

/** Precio actual de todos los símbolos listados de un exchange. */
export async function fetchPrices(exchange: ExchangeId): Promise<Record<string, number>> {
  const { symbols } = EXCHANGES[exchange];
  if (exchange === 'binance') {
    const query = encodeURIComponent(JSON.stringify(symbols.map((s) => `${s}USDT`)));
    const rows: { symbol: string; price: string }[] = await getJson(`${BINANCE_REST}/ticker/price?symbols=${query}`);
    return Object.fromEntries(rows.map((r) => [r.symbol.replace(/USDT$/, ''), +r.price]));
  }
  const mids: Record<string, string> = await hlInfo({ type: 'allMids' });
  return Object.fromEntries(symbols.filter((s) => mids[s]).map((s) => [s, +mids[s]]));
}
