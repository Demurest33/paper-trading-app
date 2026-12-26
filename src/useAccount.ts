import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { emptyAccount, type Account } from './engine';

const KEY = 'paper-trading:v1';

/** Cuenta de mentira, guardada en el teléfono. `ready` evita sobrescribirla antes de leerla. */
export function useAccount() {
  const [account, setAccount] = useState<Account>(emptyAccount);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const data = JSON.parse(raw ?? 'null');
        if (data && typeof data.cash === 'number' && Array.isArray(data.positions) && Array.isArray(data.trades)) {
          setAccount(data);
        }
      })
      .catch(() => {
        /* datos corruptos: empezar de cero */
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(account)).catch(() => {});
  }, [account, ready]);

  return [account, setAccount, ready] as const;
}
