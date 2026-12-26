export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const signedUsd = (n: number) => {
  const cents = Math.round(n * 100) / 100 || 0; // evita "-$0.00"
  return `${cents >= 0 ? '+' : ''}${usd(cents)}`;
};

export const price = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: n < 10 ? 5 : 2 });

export const tone = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : '');
