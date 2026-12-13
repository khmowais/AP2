import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import type { MapFocusTarget } from '@/domain/map-focus';

type MapFocusContextValue = {
  pendingFocus: MapFocusTarget | null;
  requestFocus: (target: MapFocusTarget) => void;
  consumeFocus: () => void;
};

const MapFocusContext = createContext<MapFocusContextValue | null>(null);

/**
 * A pending map focus survives tab switches. The directory sets it when a
 * location is filtered or searched; the map consumes it the next time it gains
 * focus, so searching never yanks the user away from the results list.
 */
export function MapFocusProvider({ children }: PropsWithChildren) {
  const [pendingFocus, setPendingFocus] = useState<MapFocusTarget | null>(null);

  const requestFocus = useCallback((target: MapFocusTarget) => {
    setPendingFocus(target);
  }, []);

  const consumeFocus = useCallback(() => setPendingFocus(null), []);

  const value = useMemo<MapFocusContextValue>(
    () => ({ pendingFocus, requestFocus, consumeFocus }),
    [consumeFocus, pendingFocus, requestFocus],
  );

  return <MapFocusContext value={value}>{children}</MapFocusContext>;
}

export function useMapFocus(): MapFocusContextValue {
  const context = useContext(MapFocusContext);
  if (!context) {
    throw new Error('useMapFocus must be used inside MapFocusProvider');
  }
  return context;
}
