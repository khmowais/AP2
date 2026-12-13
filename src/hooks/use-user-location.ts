import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Coordinate } from '@/domain/types';

export type UserLocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'error';

export type UserLocationState = {
  coordinate: Coordinate | null;
  status: UserLocationStatus;
  error: string | null;
  canAskAgain: boolean;
  isWatching: boolean;
};

const INITIAL_STATE: UserLocationState = {
  coordinate: null,
  status: 'idle',
  error: null,
  canAskAgain: true,
  isWatching: false,
};

/**
 * Foreground-only location access.
 *
 * The coordinate stays in memory for the current session and is never written
 * to storage or sent to a server. Operators are sorted on-device by distance.
 */
export function useUserLocation() {
  const [state, setState] = useState<UserLocationState>(INITIAL_STATE);
  const watchRef = useRef<{ remove: () => void } | null>(null);

  const stopWatching = useCallback(() => {
    watchRef.current?.remove();
    watchRef.current = null;
    setState((current) => ({ ...current, isWatching: false }));
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stopWatching();
    });
    return () => subscription.remove();
  }, [stopWatching]);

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
          isWatching: false,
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
          isWatching: false,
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

      setState({
        coordinate,
        status: 'granted',
        error: null,
        canAskAgain: true,
        isWatching: false,
      });
      return coordinate;
    } catch (locationError) {
      console.warn('Could not read device location', locationError);
      setState({
        coordinate: null,
        status: 'error',
        error: 'Could not read your location. Try again, or pick a city instead.',
        canAskAgain: true,
        isWatching: false,
      });
      return null;
    }
  }, []);

  /**
   * Starts a foreground-only position watcher. The first fix is returned
   * immediately so the map can show the user dot without waiting for the
   * first streamed update. The watcher is stopped when the map loses focus
   * or the component unmounts.
   */
  const startWatching = useCallback(async (): Promise<Coordinate | null> => {
    setState((current) => ({ ...current, status: 'requesting', error: null }));

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setState({
          coordinate: null,
          status: 'error',
          error: 'Location services are turned off. Enable them in system settings, or pick a city instead.',
          canAskAgain: true,
          isWatching: false,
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
          isWatching: false,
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

      watchRef.current?.remove();
      watchRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 3_000,
          distanceInterval: 10,
        },
        (nextPosition) => {
          setState((current) => ({
            ...current,
            coordinate: {
              latitude: nextPosition.coords.latitude,
              longitude: nextPosition.coords.longitude,
            },
            status: 'granted',
            error: null,
          }));
        },
      );

      setState({
        coordinate,
        status: 'granted',
        error: null,
        canAskAgain: true,
        isWatching: true,
      });
      return coordinate;
    } catch (locationError) {
      console.warn('Could not start location updates', locationError);
      setState({
        coordinate: null,
        status: 'error',
        error: 'Could not read your location. Try again, or pick a city instead.',
        canAskAgain: true,
        isWatching: false,
      });
      return null;
    }
  }, []);

  return { ...state, requestLocation, startWatching, stopWatching };
}
