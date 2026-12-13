import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { router, type Href } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

export type TabName = 'map' | 'callsigns' | 'repeaters' | 'settings';

const ORDER: TabName[] = ['map', 'callsigns', 'repeaters', 'settings'];
const PATHS: Record<TabName, Href> = {
  map: '/',
  callsigns: '/directory',
  repeaters: '/repeaters',
  settings: '/settings',
};

/**
 * Edge swipes switch tabs without fighting the map's one-finger pan.
 * The gesture is limited to a narrow strip at each screen edge, so normal
 * content and map gestures keep their expected behaviour.
 */
export function EdgeTabSwipe({
  current,
  children,
}: {
  current: TabName;
  children: React.ReactNode;
}) {
  const theme = useTheme();

  const go = useCallback(
    (direction: -1 | 1) => {
      const index = ORDER.indexOf(current);
      const next = ORDER[index + direction];
      if (next) router.navigate(PATHS[next]);
    },
    [current],
  );

  const swipe = useCallback(
    (direction: -1 | 1) =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-18, 18])
        .failOffsetY([-14, 14])
        .onEnd((event) => {
          if (Math.abs(event.translationX) < 42) return;
          if (event.translationX < 0) go(1);
          else go(-1);
        }),
    [go],
  );

  const nextSwipe = swipe(1);
  const previousSwipe = swipe(-1);

  return (
    <View style={styles.container}>
      {children}
      <GestureDetector gesture={nextSwipe}>
        <View
          accessible={false}
          pointerEvents="auto"
          style={[styles.edge, styles.right, { backgroundColor: theme.background }]}
        />
      </GestureDetector>
      <GestureDetector gesture={previousSwipe}>
        <View
          accessible={false}
          pointerEvents="auto"
          style={[styles.edge, styles.left, { backgroundColor: theme.background }]}
        />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 18,
    opacity: 0,
  },
  left: {
    left: 0,
  },
  right: {
    right: 0,
  },
});
