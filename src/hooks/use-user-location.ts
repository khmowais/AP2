import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

import type { Coordinate } from '@/domain/types';

export type UserLocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'error';

export type UserLocationState = {
  coordinate: Coordinate | null;
  status: UserLocationStatus;
  error: string | null;
  canAskAgain: boolean;
};

const INITIAL_STATE: UserLocationState = {
  coordinate: null,
  status: 'idle',
  error: null,
  canAskAgain: true,
};

/**
 * Foreground-only location access.
 *
 * The coordinate stays in memory for the current session and is never written
 * to storage or sent to a server. Operators are sorted on-device by distance.
 */
export function useUserLocation() {
  const [state, setState] = useState<UserLocationState>(INITIAL_STATE);

  const requestLocation = useCallback(async (): Promise<Coordinate | null> => {
    setState((current) => ({ ...current, status: 'requesting', error: null }));

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setState({
          coordinate: null,
          status: 'error',
          error: 'Location services are turned off. Enable them in system settings, or pick a city instead.',
          canAskAgain: true,
        });
        return null;
      }

      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      if (permission.status !== 'granted') {
        setState({
          coordinate: null,
          status: 'denied',
          error:
            'Location permission was denied. You can still choose a city to see operators nearby.',
          canAskAgain: permission.canAskAgain,
        });
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coordinate: Coordinate = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };

      setState({ coordinate, status: 'granted', error: null, canAskAgain: true });
      return coordinate;
    } catch (locationError) {
      console.warn('Could not read device location', locationError);
      setState({
        coordinate: null,
        status: 'error',
        error: 'Could not read your location. Try again, or pick a city instead.',
        canAskAgain: true,
      });
      return null;
    }
  }, []);

  return { ...state, requestLocation };
}
