import { useEffect, useState } from 'react';
import { EXCHANGES, fetchPrices, type ExchangeId } from './exchanges';
import { priceKey } from './engine';

const POLL_MS = 2000;
const STALE_MS = 10_000;

/** Precios actuales de ambos exchanges. Un precio viejo se descarta para no operar con él. */
export function usePrices() {
  const [quotes, setQuotes] = useState<Record<string, { price: number; at: number }>>({});
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let alive = true;
    const timers: number[] = [];
    const poll = async (exchange: ExchangeId) => {
      try {
        const prices = await fetchPrices(exchange);
        if (!alive) return;
        const at = Date.now();
        setQuotes((q) => ({
          ...q,
          ...Object.fromEntries(Object.entries(prices).map(([s, price]) => [priceKey(exchange, s), { price, at }])),
        }));
      } catch {
        /* se reintenta; si persiste, el precio caduca */
      }
      if (alive) timers.push(window.setTimeout(() => poll(exchange), POLL_MS));
    };
    (Object.keys(EXCHANGES) as ExchangeId[]).forEach(poll);
    const clock = window.setInterval(() => setNow(Date.now()), POLL_MS);
    return () => {
      alive = false;
      timers.forEach(window.clearTimeout);
      window.clearInterval(clock);
    };
  }, []);

  return Object.fromEntries(
    Object.entries(quotes)
      .filter(([, q]) => now - q.at < STALE_MS)
      .map(([k, q]) => [k, q.price]),
  );
}
