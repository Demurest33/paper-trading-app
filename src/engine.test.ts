import { describe, expect, it } from 'vitest';
import {
  FEE_RATE, closePosition, deposit, emptyAccount, equity, liquidate, liquidationPrice, marginFor, openPosition, type Side,
} from './engine';

const open = (side: Side, leverage = 10) =>
  openPosition(deposit(emptyAccount(), 1000), {
    exchange: 'binance', symbol: 'BTC', side, margin: 100, leverage, price: 100,
  });

describe('motor de paper trading', () => {
  it('long ganador: suma PnL y descuenta ambas comisiones', () => {
    const acc = open('long');
    const done = closePosition(acc, acc.positions[0].id, 110);
    const fees = 1000 * FEE_RATE + 1100 * FEE_RATE;
    expect(done.cash).toBeCloseTo(1100 - fees);
    expect(done.trades[0].pnl).toBeCloseTo(100 - fees);
  });

  it('short gana cuando el precio baja', () => {
    const acc = open('short');
    expect(equity(acc, { 'binance:BTC': 90 })).toBeCloseTo(1100 - 1000 * FEE_RATE);
  });

  it('liquida y se pierde solo el margen', () => {
    const acc = open('long');
    expect(liquidationPrice(acc.positions[0])).toBeCloseTo(90.5);
    const after = liquidate(acc, { 'binance:BTC': 80 });
    expect(after.positions).toHaveLength(0);
    expect(after.trades[0].liquidated).toBe(true);
    expect(after.cash).toBeCloseTo(900 - 1000 * FEE_RATE);
  });

  it('no permite operar sin saldo suficiente', () => {
    expect(() =>
      openPosition(deposit(emptyAccount(), 100), {
        exchange: 'binance', symbol: 'BTC', side: 'long', margin: 100, leverage: 5, price: 100,
      }),
    ).toThrow(/insuficiente/);
  });

  it('el 100 % del saldo alcanza para margen y comisión con cualquier apalancamiento', () => {
    for (const cash of [10, 1000, 1234.57]) {
      for (const leverage of [1, 5, 50]) {
        const account = deposit(emptyAccount(), cash);
        const after = openPosition(account, {
          exchange: 'binance', symbol: 'BTC', side: 'long', margin: marginFor(cash, 100, leverage), leverage, price: 100,
        });
        expect(after.cash).toBeGreaterThanOrEqual(0);
        expect(after.cash).toBeLessThan(0.05);
      }
    }
  });

  it('rechaza depósitos inválidos', () => {
    for (const bad of [0, -5, NaN, Infinity]) expect(() => deposit(emptyAccount(), bad)).toThrow();
  });
});
