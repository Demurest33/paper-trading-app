'use dom';

import { IS_DOM } from 'expo/dom';
import { useEffect, useRef, useState } from 'react';
import { CandlestickSeries, ColorType, createChart, LineStyle, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts';
import { fetchCandles, subscribeCandles, type Candle, type ExchangeId, type Interval } from '../src/exchanges';
import { liquidationPrice, type Position } from '../src/engine';

// La librería pinta en UTC; se desplaza para mostrar hora local.
const toBar = (c: Candle) => ({
  ...c,
  time: (Math.floor(c.time / 1000) - new Date(c.time).getTimezoneOffset() * 60) as UTCTimestamp,
});

interface Props {
  exchange: ExchangeId;
  symbol: string;
  interval: Interval;
  positions: Position[];
  dom?: import('expo/dom').DOMProps;
}

export default function Chart({ exchange, symbol, interval, positions }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const live = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [series, setSeries] = useState<ISeriesApi<'Candlestick'> | null>(null);
  const [status, setStatus] = useState('Cargando…');

  useEffect(() => {
    const chart = createChart(container.current!, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: '#131722' }, textColor: '#9aa4b2' },
      grid: { vertLines: { color: '#1e2433' }, horzLines: { color: '#1e2433' } },
      timeScale: { timeVisible: true, secondsVisible: false },
    });
    const s = chart.addSeries(CandlestickSeries, {
      upColor: '#22c55e', downColor: '#ef4444', wickUpColor: '#22c55e', wickDownColor: '#ef4444', borderVisible: false,
    });
    live.current = s;
    setSeries(s);
    setStatus('Cargando…');

    const abort = new AbortController();
    let unsubscribe: (() => void) | undefined;
    fetchCandles(exchange, symbol, interval, abort.signal)
      .then((candles) => {
        if (abort.signal.aborted) return;
        s.setData(candles.map(toBar));
        setStatus('');
        let last = candles.at(-1)?.time ?? 0;
        unsubscribe = subscribeCandles(exchange, symbol, interval, (c) => {
          if (c.time < last) return;
          last = c.time;
          s.update(toBar(c));
        });
      })
      .catch((e) => {
        if (!abort.signal.aborted) setStatus(`No se pudo cargar el gráfico (${e.message})`);
      });

    return () => {
      abort.abort();
      unsubscribe?.();
      live.current = null;
      setSeries(null);
      chart.remove();
    };
  }, [exchange, symbol, interval]);

  // Líneas de entrada y liquidación de las posiciones de este mercado.
  useEffect(() => {
    // Tras cambiar de mercado, `series` apunta al gráfico viejo hasta el siguiente render.
    if (!series || live.current !== series) return;
    const lines = positions
      .filter((p) => p.exchange === exchange && p.symbol === symbol)
      .flatMap((p) => [
        series.createPriceLine({
          price: p.entry, color: p.side === 'long' ? '#22c55e' : '#ef4444', title: `${p.side} ${p.leverage}x`,
        }),
        series.createPriceLine({ price: liquidationPrice(p), color: '#f59e0b', lineStyle: LineStyle.Dashed, title: 'liq' }),
      ]);
    return () => {
      // Si el gráfico ya se destruyó, tocarlo programa un repintado que falla.
      if (live.current === series) lines.forEach((l) => series.removePriceLine(l));
    };
  }, [series, positions, exchange, symbol]);

  return (
    <div style={{ position: 'relative', width: '100%', height: IS_DOM ? '100vh' : '100%', background: '#131722', fontFamily: 'sans-serif' }}>
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      {status && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#9aa4b2', zIndex: 3 }}>
          {status}
        </div>
      )}
    </div>
  );
}
