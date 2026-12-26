// Motor de paper trading: funciones puras, sin red ni DOM.
import type { ExchangeId } from './exchanges';

export const FEE_RATE = 0.00045; // comisión taker simulada (0.045 %)
export const MAINTENANCE_RATE = 0.005; // margen de mantenimiento (0.5 %)
export const MAX_LEVERAGE = 50;

export type Side = 'long' | 'short';

export interface Position {
  id: string;
  exchange: ExchangeId;
  symbol: string;
  side: Side;
  size: number; // en unidades de la moneda
  entry: number;
  margin: number;
  leverage: number;
  openFee: number;
  openedAt: number;
}

export interface Trade extends Position {
  exit: number;
  closedAt: number;
  pnl: number; // neto, ya con comisiones
  liquidated: boolean;
}

export interface Account {
  cash: number; // saldo libre
  deposited: number;
  positions: Position[];
  trades: Trade[];
}

export const emptyAccount = (): Account => ({ cash: 0, deposited: 0, positions: [], trades: [] });

const direction = (side: Side) => (side === 'long' ? 1 : -1);

export const unrealizedPnl = (p: Position, price: number) => (price - p.entry) * p.size * direction(p.side);

export const liquidationPrice = (p: Pick<Position, 'entry' | 'leverage' | 'side'>) =>
  p.entry * (1 - direction(p.side) * (1 / p.leverage - MAINTENANCE_RATE));

export const isLiquidated = (p: Position, price: number) =>
  p.side === 'long' ? price <= liquidationPrice(p) : price >= liquidationPrice(p);

export function deposit(account: Account, amount: number): Account {
  if (!(amount > 0) || !Number.isFinite(amount)) throw new Error('El depósito debe ser mayor a 0');
  return { ...account, cash: account.cash + amount, deposited: account.deposited + amount };
}

/** Margen para usar un % del saldo libre, dejando lo necesario para la comisión de apertura. */
export const marginFor = (cash: number, percent: number, leverage: number) =>
  Math.floor(((cash * percent) / 100 / (1 + leverage * FEE_RATE)) * 100) / 100;

export interface Order {
  exchange: ExchangeId;
  symbol: string;
  side: Side;
  margin: number;
  leverage: number;
  price: number;
}

export function openPosition(account: Account, order: Order, now = Date.now()): Account {
  const { margin, leverage, price } = order;
  if (!(price > 0)) throw new Error('Aún no hay precio');
  if (!(margin > 0) || !Number.isFinite(margin)) throw new Error('El margen debe ser mayor a 0');
  if (!(leverage >= 1 && leverage <= MAX_LEVERAGE)) throw new Error(`El apalancamiento va de 1x a ${MAX_LEVERAGE}x`);

  const notional = margin * leverage;
  const openFee = notional * FEE_RATE;
  if (margin + openFee > account.cash + 1e-9) throw new Error('Saldo insuficiente (margen + comisión)');

  const position: Position = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    exchange: order.exchange,
    symbol: order.symbol,
    side: order.side,
    size: notional / price,
    entry: price,
    margin,
    leverage,
    openFee,
    openedAt: now,
  };
  return { ...account, cash: account.cash - margin - openFee, positions: [position, ...account.positions] };
}

export function closePosition(account: Account, id: string, price: number, now = Date.now()): Account {
  const p = account.positions.find((x) => x.id === id);
  if (!p) return account;

  const liquidated = isLiquidated(p, price);
  const exit = liquidated ? liquidationPrice(p) : price;
  // En liquidación se pierde todo el margen.
  const payout = liquidated ? 0 : Math.max(0, p.margin + unrealizedPnl(p, exit) - p.size * exit * FEE_RATE);

  return {
    ...account,
    cash: account.cash + payout,
    positions: account.positions.filter((x) => x.id !== id),
    trades: [{ ...p, exit, closedAt: now, pnl: payout - p.margin - p.openFee, liquidated }, ...account.trades],
  };
}

export const priceKey = (exchange: ExchangeId, symbol: string) => `${exchange}:${symbol}`;

export function liquidate(account: Account, prices: Record<string, number>): Account {
  return account.positions.reduce((acc, p) => {
    const price = prices[priceKey(p.exchange, p.symbol)];
    return price && isLiquidated(p, price) ? closePosition(acc, p.id, price) : acc;
  }, account);
}

/** Saldo libre + margen + PnL abierto. Sin precio, la posición cuenta a precio de entrada. */
export const equity = (account: Account, prices: Record<string, number>) =>
  account.positions.reduce((total, p) => {
    const price = prices[priceKey(p.exchange, p.symbol)] ?? p.entry;
    return total + Math.max(0, p.margin + unrealizedPnl(p, price));
  }, account.cash);
