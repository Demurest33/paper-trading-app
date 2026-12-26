import Slider from '@react-native-community/slider';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Chart from './components/Chart';
import {
  FEE_RATE, closePosition, deposit, emptyAccount, equity, liquidate, liquidationPrice, marginFor,
  openPosition, priceKey, unrealizedPnl, type Side,
} from './src/engine';
import { EXCHANGES, INTERVALS, type ExchangeId, type Interval } from './src/exchanges';
import { price as fmtPrice, signedUsd, usd } from './src/format';
import { Button, Chips, Field, Line, colors, styles, toneColor } from './src/ui';
import { useAccount } from './src/useAccount';
import { usePrices } from './src/usePrices';

const LEVERAGES = [1, 2, 5, 10, 25, 50] as const;

export default function App() {
  const [account, setAccount, ready] = useAccount();
  const prices = usePrices();
  const [exchange, setExchange] = useState<ExchangeId>('binance');
  const [symbol, setSymbol] = useState('BTC');
  const [interval, setInterval] = useState<Interval>('15m');
  const [amount, setAmount] = useState('1000');
  const [percent, setPercent] = useState(10);
  const [leverage, setLeverage] = useState<number>(5);
  const [error, setError] = useState('');

  const current = prices[priceKey(exchange, symbol)];
  const total = equity(account, prices);
  const totalPnl = total - account.deposited;
  const margin = marginFor(account.cash, percent, leverage);
  const notional = margin * leverage;

  useEffect(() => {
    if (ready) setAccount((a) => liquidate(a, prices));
  }, [prices, ready, setAccount]);

  const attempt = (action: () => void) => {
    try {
      action();
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const trade = (side: Side) =>
    attempt(() =>
      setAccount(openPosition(account, { exchange, symbol, side, margin, leverage, price: current })),
    );

  const changeExchange = (next: ExchangeId) => {
    setExchange(next);
    if (!EXCHANGES[next].symbols.includes(symbol)) setSymbol('BTC');
  };

  const reset = () => {
    const run = () => setAccount(emptyAccount());
    const message = '¿Borrar saldo, posiciones e historial?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) run();
      return;
    }
    Alert.alert('Reiniciar cuenta', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {ready && (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
              <View style={styles.panel}>
                <Text style={styles.muted}>Valor de la cuenta (dinero ficticio)</Text>
                <Text style={[styles.text, { fontSize: 28, fontWeight: '700' }]}>{usd(total)}</Text>
                <Line label="PnL total" value={signedUsd(totalPnl)} color={toneColor(totalPnl)} />
                <Line label="Saldo libre" value={usd(account.cash)} />
                <Line label="Depositado" value={usd(account.deposited)} />
              </View>

              <View style={styles.panel}>
                <Chips
                  options={Object.keys(EXCHANGES) as ExchangeId[]}
                  value={exchange}
                  onChange={changeExchange}
                  label={(id) => EXCHANGES[id].name}
                />
                <Chips options={EXCHANGES[exchange].symbols} value={symbol} onChange={setSymbol} />
                <Text style={[styles.text, { fontSize: 22, fontWeight: '700' }]}>
                  {symbol} {current ? fmtPrice(current) : '—'}
                </Text>
                <View style={{ height: 320, overflow: 'hidden' }}>
                  <Chart
                    exchange={exchange}
                    symbol={symbol}
                    interval={interval}
                    positions={account.positions}
                    dom={{ scrollEnabled: false, nestedScrollEnabled: true, style: { flex: 1 } }}
                  />
                </View>
                <Chips options={INTERVALS} value={interval} onChange={setInterval} />
              </View>

              <View style={styles.panel}>
                <Text style={styles.title}>Orden a mercado</Text>
                <Line label={`Margen: ${percent}% del saldo libre`} value={usd(margin)} />
                <Slider
                  accessibilityLabel="Porcentaje del saldo libre a usar"
                  minimumValue={10}
                  maximumValue={100}
                  step={1}
                  value={percent}
                  onValueChange={(v) => setPercent(Math.round(v))}
                  minimumTrackTintColor={colors.accent}
                  maximumTrackTintColor={colors.border}
                  thumbTintColor={colors.accent}
                  style={{ height: 40 }}
                />
                <Text style={styles.muted}>Apalancamiento</Text>
                <Chips options={LEVERAGES} value={leverage} onChange={setLeverage} label={(n) => `${n}x`} />
                <Text style={styles.muted}>Tamaño {usd(notional)} · comisión {usd(notional * FEE_RATE)}</Text>
                <View style={styles.row}>
                  <View style={styles.grow}><Button title="Long" color="#16a34a" disabled={!current || margin <= 0} onPress={() => trade('long')} /></View>
                  <View style={styles.grow}><Button title="Short" color="#dc2626" disabled={!current || margin <= 0} onPress={() => trade('short')} /></View>
                </View>
                {!!error && <Text accessibilityRole="alert" style={{ color: colors.down }}>{error}</Text>}
              </View>

              <View style={styles.panel}>
                <Text style={styles.title}>Depositar saldo ficticio</Text>
                <View style={styles.row}>
                  <View style={styles.grow}>
                    <Field accessibilityLabel="Monto a depositar" value={amount} onChangeText={setAmount} />
                  </View>
                  <Button title="Depositar" onPress={() => attempt(() => setAccount(deposit(account, Number(amount))))} />
                </View>
              </View>

              <Text style={styles.title}>Posiciones abiertas</Text>
              {account.positions.length === 0 && <Text style={styles.muted}>No tienes posiciones abiertas.</Text>}
              {account.positions.map((p) => {
                const mark = prices[priceKey(p.exchange, p.symbol)];
                const pnl = mark ? unrealizedPnl(p, mark) : 0;
                return (
                  <View key={p.id} style={styles.panel}>
                    <Line label={`${p.symbol} · ${EXCHANGES[p.exchange].name}`} value={`${p.side} ${p.leverage}x`} />
                    <Line label="Entrada / actual" value={`${fmtPrice(p.entry)} / ${mark ? fmtPrice(mark) : '—'}`} />
                    <Line label="Liquidación" value={fmtPrice(liquidationPrice(p))} />
                    <Line
                      label="PnL"
                      value={mark ? `${signedUsd(pnl)} (${((pnl / p.margin) * 100).toFixed(2)}%)` : '—'}
                      color={toneColor(pnl)}
                    />
                    <Button title="Cerrar" disabled={!mark} onPress={() => setAccount(closePosition(account, p.id, mark))} />
                  </View>
                );
              })}

              <Text style={styles.title}>Historial</Text>
              {account.trades.length === 0 && <Text style={styles.muted}>Aquí verás cuánto habrías ganado o perdido.</Text>}
              {account.trades.map((t) => (
                <View key={t.id} style={styles.panel}>
                  <Line label={`${t.symbol} · ${t.side} ${t.leverage}x${t.liquidated ? ' · liquidada' : ''}`} value={signedUsd(t.pnl)} color={toneColor(t.pnl)} />
                  <Line label="Entrada / salida" value={`${fmtPrice(t.entry)} / ${fmtPrice(t.exit)}`} />
                  <Line label="Cierre" value={new Date(t.closedAt).toLocaleString('es-MX')} />
                </View>
              ))}

              <Button title="Reiniciar cuenta" onPress={reset} />
              <Text style={[styles.muted, { textAlign: 'center' }]}>
                Simulador educativo. No usa dinero real ni es asesoría financiera.
              </Text>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
