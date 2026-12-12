import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export type ConnectivityState = {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  isOffline: boolean;
  isOnline: boolean;
};

const INITIAL_STATE: ConnectivityState = {
  isConnected: null,
  isInternetReachable: null,
  isOffline: false,
  isOnline: false,
};

/** Cross-platform connectivity state used to gate network sync and live activity. */
export function useConnectivity(): ConnectivityState {
  const [state, setState] = useState<ConnectivityState>(INITIAL_STATE);

  useEffect(() => {
    let active = true;

    function update(isConnected: boolean | null, isInternetReachable: boolean | null) {
      if (!active) return;
      const isOffline = isConnected === false || isInternetReachable === false;
      const isOnline = isConnected === true && isInternetReachable !== false;
      setState({ isConnected, isInternetReachable, isOffline, isOnline });
    }

    const unsubscribe = NetInfo.addEventListener((netInfoState) => {
      update(netInfoState.isConnected, netInfoState.isInternetReachable);
    });

    NetInfo.fetch()
      .then((netInfoState) => update(netInfoState.isConnected, netInfoState.isInternetReachable))
      .catch(() => update(null, null));

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return state;
}
