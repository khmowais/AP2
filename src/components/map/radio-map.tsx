// react-native-gesture-handler invokes gesture callbacks from native events, not during render.
// The refs intentionally hold the latest viewport for smooth pan/pinch updates.
/* eslint-disable react-hooks/refs */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, {
  Circle,
  G,
  Image as SvgImage,
  Path,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

import {
  PAKISTAN_BOUNDS,
  PAKISTAN_OUTLINE,
  PAKISTAN_PROVINCES,
} from '@/data/map/pakistan-geometry';
import { TERRAIN_IMAGES } from '@/data/map/terrain-image';
import {
  TERRAIN_DETAIL,
  TERRAIN_DETAIL_MIN_SCALE,
  TERRAIN_OVERVIEW,
  boxContains,
  contourIntervalForScale,
  contourLabelsForInterval,
  contourLevelsForInterval,
} from '@/data/map/terrain';
import { clusterScreenPoints, type ScreenCluster } from '@/domain/clusters';
import { findRepeaterActivity } from '@/domain/activity';
import { formatFrequency } from '@/domain/format';
import type { MapFocusTarget } from '@/domain/map-focus';
import type { Coordinate, Operator, Repeater, RepeaterActivity } from '@/domain/types';
import { ThemedText } from '@/components/themed-text';
import { MapControls, MapLegend } from '@/components/map/map-overlay';
import { MAP_CITIES } from '@/data/map/cities';
import { MaxContentWidth, Radius } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import {
  createProjector,
  projectOutline,
  projectProvinces,
  projectTerrainBox,
} from '@/components/map/projection';

const MIN_SCALE = 1;
const MAX_SCALE = 10;
const CLUSTER_RADIUS_PX = 30;

export type OperatorSelection = {
  title: string;
  subtitle: string;
  operators: Operator[];
  coordinate: Coordinate;
};

type RadioMapProps = {
  operators: readonly Operator[];
  repeaters: readonly Repeater[];
  activity?: RepeaterActivity | null;
  userLocation?: Coordinate | null;
  focus?: MapFocusTarget | null;
  onUserInteraction?: () => void;
  onSelectOperators: (selection: OperatorSelection) => void;
  onSelectRepeater: (repeater: Repeater) => void;
};

type CityGroup = {
  key: string;
  city: string;
  region: string;
  coordinate: Coordinate;
  operators: Operator[];
};

type Viewport = {
  scale: number;
  x: number;
  y: number;
};

function groupOperatorsByCity(operators: readonly Operator[]): CityGroup[] {
  const groups = new Map<string, CityGroup>();

  for (const operator of operators) {
    if (!operator.location || operator.countryCode !== 'PK') continue;

    const key = [
      operator.city,
      operator.region ?? '',
      operator.location.latitude.toFixed(4),
      operator.location.longitude.toFixed(4),
    ].join('|');

    const existing = groups.get(key);
    if (existing) {
      existing.operators.push(operator);
    } else {
      groups.set(key, {
        key,
        city: operator.city,
        region: operator.region ?? '',
        coordinate: operator.location,
        operators: [operator],
      });
    }
  }

  return [...groups.values()];
}

function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

function clampTranslation(value: number, dimension: number, scale: number): number {
  const limit = ((scale - 1) * dimension) / 2 + 32;
  return Math.min(limit, Math.max(-limit, value));
}

function markerLabel(title: string): string {
  return title.length > 18 ? `${title.slice(0, 17)}…` : title;
}

function operatorMarkerRadius(weight: number): number {
  return 12 + Math.min(10, Math.sqrt(weight) * 2);
}

export function RadioMap({
  operators,
  repeaters,
  activity = null,
  userLocation = null,
  focus = null,
  onUserInteraction,
  onSelectOperators,
  onSelectRepeater,
}: RadioMapProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const window = useWindowDimensions();
  const [size, setSize] = useState(() => ({
    width: Math.min(window.width, MaxContentWidth),
    height: Math.max(320, window.height - 320),
  }));
  const [viewport, setViewport] = useState<Viewport>({ scale: 1, x: 0, y: 0 });
  const [selectedClusterKey, setSelectedClusterKey] = useState<string | null>(null);
  const [selectedRepeaterId, setSelectedRepeaterId] = useState<string | null>(null);
  const viewportRef = useRef(viewport);
  const gestureStartRef = useRef<Viewport>(viewport);
  const pendingViewportRef = useRef<Viewport | null>(null);
  const frameRef = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const projector = useMemo(
    () => createProjector(size.width, size.height, PAKISTAN_BOUNDS),
    [size.width, size.height],
  );

  const cancelScheduledViewport = useCallback(() => {
    pendingViewportRef.current = null;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  /**
   * Gestures can emit more often than the display refreshes. Coalescing to one
   * state update per frame keeps panning and pinching responsive on slower
   * phones instead of re-rendering the map for every native event.
   */
  const scheduleViewport = useCallback((next: Viewport) => {
    viewportRef.current = next;
    pendingViewportRef.current = next;
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const pending = pendingViewportRef.current;
      pendingViewportRef.current = null;
      if (pending) setViewport(pending);
    });
  }, []);

  const handleLayout = (width: number, height: number) => {
    if (width === size.width && height === size.height) return;
    cancelScheduledViewport();
    setSize({ width, height });
    setViewport({ scale: 1, x: 0, y: 0 });
    setSelectedClusterKey(null);
  };

  const geography = useMemo(() => {
    if (size.width === 0 || size.height === 0) {
      return { provinces: [], outline: [] };
    }
    return {
      provinces: projectProvinces(PAKISTAN_PROVINCES, projector.project),
      outline: projectOutline(PAKISTAN_OUTLINE, projector.project),
    };
  }, [projector, size.width, size.height]);

  const layerBoxes = useMemo(
    () => ({
      overview: projectTerrainBox(projector.project, TERRAIN_OVERVIEW),
      detail: projectTerrainBox(projector.project, TERRAIN_DETAIL),
    }),
    [projector],
  );

  // The detailed raster is only mounted when it can cover the whole viewport.
  // That keeps only one terrain bitmap decoded on low-memory phones and avoids
  // showing a sharp layer with blurry base map visible around its edges.
  const visibleContentBox = {
    x: size.width / 2 - (size.width / 2 + viewport.x) / viewport.scale,
    y: size.height / 2 - (size.height / 2 + viewport.y) / viewport.scale,
    width: size.width / viewport.scale,
    height: size.height / viewport.scale,
  };
  const detailActive =
    viewport.scale >= TERRAIN_DETAIL_MIN_SCALE &&
    boxContains(layerBoxes.detail, visibleContentBox);

  const activeLayer = detailActive ? TERRAIN_DETAIL : TERRAIN_OVERVIEW;
  const activeContours = activeLayer.contours;
  const terrain = detailActive ? layerBoxes.detail : layerBoxes.overview;
  const contourInterval = contourIntervalForScale(viewport.scale);

  // The interval only changes at zoom thresholds, so the path arrays stay
  // referentially stable while panning instead of being rebuilt every frame.
  const contourLevels = useMemo(
    () => contourLevelsForInterval(activeContours, contourInterval),
    [activeContours, contourInterval],
  );
  const contourLabels = useMemo(() => {
    const labels = contourLabelsForInterval(activeContours, contourInterval);
    // Keep close-up labels for high zoom; at city-entry zoom use only index
    // labels so contour numbers do not compete with city names and markers.
    return viewport.scale >= 4 ? labels : labels.filter((label) => label.m % 2000 === 0);
  }, [activeContours, contourInterval, viewport.scale]);
  const contourScaleX = terrain.width / activeContours.width;
  const contourScaleY = terrain.height / activeContours.height;
  const isDark = scheme === 'dark';

  const cityGroups = useMemo(() => groupOperatorsByCity(operators), [operators]);

  const screenToView = useCallback(
    (point: { x: number; y: number }) => {
      const centerX = size.width / 2;
      const centerY = size.height / 2;
      return {
        x: centerX + viewport.x + viewport.scale * (point.x - centerX),
        y: centerY + viewport.y + viewport.scale * (point.y - centerY),
      };
    },
    [size.height, size.width, viewport],
  );

  const clusters = useMemo(() => {
    if (size.width === 0) return [];

    const points = cityGroups.map((group) => {
      const projected = projector.project(group.coordinate);
      const screen = {
        x:
          size.width / 2 +
          viewport.x +
          viewport.scale * (projected.x - size.width / 2),
        y:
          size.height / 2 +
          viewport.y +
          viewport.scale * (projected.y - size.height / 2),
      };
      return {
        key: group.key,
        x: screen.x,
        y: screen.y,
        weight: group.operators.length,
      };
    });

    const grouped = clusterScreenPoints(points, CLUSTER_RADIUS_PX);
    const groupIndex = new Map(cityGroups.map((group) => [group.key, group]));

    return grouped
      .map((cluster: ScreenCluster) => {
        const members = cluster.members
          .map((member) => groupIndex.get(member.key))
          .filter((group): group is CityGroup => group !== undefined);
        if (members.length === 0) return null;

        const operatorList = members.flatMap((member) => member.operators);
        const cities = [...new Set(members.map((member) => member.city))];
        const title = cities.length === 1 ? cities[0] : `${cities.length} cities`;
        const subtitle =
          cities.length === 1
            ? members[0].region || 'Pakistan'
            : `${operatorList.length} operators nearby`;

        const coordinate = members.reduce(
          (accumulator, member) => ({
            latitude: accumulator.latitude + member.coordinate.latitude / members.length,
            longitude: accumulator.longitude + member.coordinate.longitude / members.length,
          }),
          { latitude: 0, longitude: 0 },
        );

        return {
          key: [...members.map((member) => member.key)].sort().join('+'),
          x: cluster.x,
          y: cluster.y,
          weight: cluster.weight,
          title,
          subtitle,
          cities,
          operators: operatorList,
          coordinate,
        };
      })
      .filter((cluster): cluster is NonNullable<typeof cluster> => cluster !== null);
  }, [cityGroups, projector, size.height, size.width, viewport]);

  const visibleClusters = useMemo(
    () =>
      clusters.filter(
        (cluster) =>
          cluster.x > -50 &&
          cluster.x < size.width + 50 &&
          cluster.y > -50 &&
          cluster.y < size.height + 50,
      ),
    [clusters, size.height, size.width],
  );

  const cityLabels = useMemo(() => {
    if (size.width === 0) return [];

    const placed: { x: number; y: number; width: number }[] = [];
    const limit =
      viewport.scale >= 4
        ? MAP_CITIES.length
        : viewport.scale >= 2.5
          ? 24
          : viewport.scale >= 1.6
            ? 12
            : 6;
    const labels: { name: string; x: number; y: number; anchorY: number }[] = [];

    for (const city of MAP_CITIES) {
      if (labels.length >= limit) break;
      const screen = screenToView(
        projector.project({ latitude: city.latitude, longitude: city.longitude }),
      );
      const width = city.name.length * 7 + 10;
      const blockedByControls = screen.x + width / 2 > size.width - 56;
      const blockedByLegend = screen.y > size.height - 70 && screen.x < 210;
      if (
        screen.x - width / 2 < 8 ||
        blockedByControls ||
        blockedByLegend ||
        screen.y < 38 ||
        screen.y > size.height - 24
      ) {
        continue;
      }

      const y = screen.y - 20;
      const overlaps = placed.some(
        (point) =>
          Math.abs(point.x - screen.x) < (point.width + width) / 2 &&
          Math.abs(point.y - y) < 18,
      );
      if (overlaps) continue;

      placed.push({ ...screen, y, width });
      labels.push({ name: city.name, x: screen.x, y, anchorY: screen.y });
    }

    return labels;
  }, [projector, screenToView, size.height, size.width, viewport.scale]);

  const scaleBar = useMemo(() => {
    const centreLatitude = 30;
    const left = projector.project({ latitude: centreLatitude, longitude: 70 });
    const right = projector.project({ latitude: centreLatitude, longitude: 71 });
    const screenPxPerDegree = (right.x - left.x) * viewport.scale;
    if (screenPxPerDegree <= 0) return null;

    const kmPerPx =
      (111.32 * Math.cos((centreLatitude * Math.PI) / 180)) / screenPxPerDegree;
    const options = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
    const targetKm = 64 * kmPerPx;
    let distance = options[0];
    for (const option of options) {
      if (option <= targetKm) distance = option;
    }
    return { label: `${distance} km`, width: distance / kmPerPx };
  }, [projector, viewport.scale]);

  const clusterLabelKeys = useMemo(() => {
    const placed: { x: number; y: number; width: number }[] = [];
    const keys = new Set<string>();
    const sorted = [...visibleClusters].sort(
      (left, right) =>
        (left.cities.length === 1 ? 0 : 1) - (right.cities.length === 1 ? 0 : 1) ||
        right.weight - left.weight,
    );

    const labelledCities = new Set(cityLabels.map((label) => label.name.toLowerCase()));

    for (const cluster of sorted) {
      if (
        cluster.cities.length === 1 &&
        labelledCities.has(cluster.title.toLowerCase())
      ) {
        continue;
      }
      const showLabel =
        viewport.scale >= 1.6 ||
        (cluster.cities.length === 1 ? cluster.weight >= 3 : cluster.weight >= 25);
      if (!showLabel) continue;

      const label = markerLabel(
        cluster.cities.length === 1 ? cluster.title : `${cluster.cities.length} cities`,
      );
      const width = label.length * 6.5 + 14;
      const radius = operatorMarkerRadius(cluster.weight);
      const y = cluster.y - radius - 20;
      const overlapsLabel = placed.some(
        (point) =>
          Math.abs(point.x - cluster.x) < (point.width + width) / 2 &&
          Math.abs(point.y - y) < 18,
      );
      const overlapsMarker = visibleClusters.some(
        (other) =>
          other.key !== cluster.key &&
          Math.abs(other.x - cluster.x) < width / 2 + operatorMarkerRadius(other.weight) + 4 &&
          Math.abs(other.y - y) < operatorMarkerRadius(other.weight) + 14,
      );
      const overlapsCityName = cityLabels.some(
        (label) =>
          Math.abs(label.x - cluster.x) < (width + label.name.length * 7 + 10) / 2 &&
          Math.abs(label.y - y) < 20,
      );
      if (overlapsLabel || overlapsMarker || overlapsCityName) continue;

      keys.add(cluster.key);
      placed.push({ x: cluster.x, y, width });
    }

    return keys;
  }, [cityLabels, visibleClusters, viewport.scale]);

  const repeaterMarkers = useMemo(() => {
    if (size.width === 0) return [];

    const buckets = new Map<string, Repeater[]>();
    for (const repeater of repeaters) {
      const key = `${repeater.location.latitude.toFixed(4)},${repeater.location.longitude.toFixed(4)}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.push(repeater);
      else buckets.set(key, [repeater]);
    }

    return [...buckets.values()].flatMap((bucket) =>
      bucket.map((repeater, index) => {
        const projected = projector.project(repeater.location);
        const screen = screenToView(projected);
        const spread = (index - (bucket.length - 1) / 2) * 24;
        // Keep repeater pins clear of the operator cluster at the city centre.
        return { repeater, x: screen.x + spread, y: screen.y + 30 };
      }),
    );
  }, [projector, repeaters, screenToView, size.width]);

  const visibleRepeaterMarkers = useMemo(
    () =>
      repeaterMarkers.filter(
        (marker) =>
          marker.x > -50 &&
          marker.x < size.width + 50 &&
          marker.y > -50 &&
          marker.y < size.height + 50,
      ),
    [repeaterMarkers, size.height, size.width],
  );

  const repeaterLabelIds = useMemo(() => {
    const placed: { x: number; y: number; width: number }[] = [];
    const keys = new Set<string>();
    const sorted = [...visibleRepeaterMarkers].sort((left, right) => {
      if (left.repeater.id === selectedRepeaterId) return -1;
      if (right.repeater.id === selectedRepeaterId) return 1;
      return left.repeater.callsign.localeCompare(right.repeater.callsign);
    });

    for (const marker of sorted) {
      const selected = marker.repeater.id === selectedRepeaterId;
      if (!selected && viewport.scale < 4) continue;
      const label = markerLabel(marker.repeater.callsign);
      const width = label.length * 6 + 14;
      const y = marker.y + 18;
      if (
        placed.some(
          (point) =>
            Math.abs(point.x - marker.x) < (point.width + width) / 2 &&
            Math.abs(point.y - y) < 18,
        )
      ) {
        continue;
      }
      keys.add(marker.repeater.id);
      placed.push({ x: marker.x, y, width });
    }
    return keys;
  }, [selectedRepeaterId, viewport.scale, visibleRepeaterMarkers]);

  const focusMarker = useMemo(() => {
    if (!focus || size.width === 0) return null;
    return { ...screenToView(projector.project(focus.coordinate)), label: focus.label };
  }, [focus, projector, screenToView, size.width]);

  const userMarker = useMemo(() => {
    if (!userLocation || size.width === 0) return null;
    return screenToView(projector.project(userLocation));
  }, [projector, screenToView, size.width, userLocation]);

  useEffect(() => {
    if (!focus || size.width === 0 || size.height === 0) return;

    const projected = projector.project(focus.coordinate);
    const scale =
      focus.scale !== undefined
        ? clampScale(focus.scale)
        : Math.max(viewportRef.current.scale, 3.2);
    const nextViewport = {
      scale,
      x: -(projected.x - size.width / 2) * scale,
      y: -(projected.y - size.height / 2) * scale,
    };
    cancelScheduledViewport();
    viewportRef.current = nextViewport;
    // Focusing a city is an external navigation event, not derived render state.
    setViewport(nextViewport);
    setSelectedClusterKey(null);
    // The focus is intentionally keyed by coordinate label so panning around a
    // newly selected city does not re-trigger on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cancelScheduledViewport,
    focus?.coordinate.latitude,
    focus?.coordinate.longitude,
    focus?.scale,
    projector,
    size.width,
    size.height,
  ]);

  const zoomBy = useCallback(
    (factor: number) => {
      setViewport((current) => {
        const scale = clampScale(current.scale * factor);
        return {
          scale,
          x: clampTranslation(current.x, size.width, scale),
          y: clampTranslation(current.y, size.height, scale),
        };
      });
    },
    [size.height, size.width],
  );

  const resetViewport = useCallback(() => {
    cancelScheduledViewport();
    setViewport({ scale: 1, x: 0, y: 0 });
    setSelectedClusterKey(null);
    setSelectedRepeaterId(null);
  }, [cancelScheduledViewport]);

  const zoomIn = useCallback(() => zoomBy(1.4), [zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / 1.4), [zoomBy]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .maxPointers(1)
        .minDistance(1)
        .onStart(() => {
          onUserInteraction?.();
          gestureStartRef.current = viewportRef.current;
        })
        .onUpdate((event) => {
          const start = gestureStartRef.current;
          scheduleViewport({
            scale: start.scale,
            x: clampTranslation(start.x + event.translationX, size.width, start.scale),
            y: clampTranslation(start.y + event.translationY, size.height, start.scale),
          });
        }),
    [onUserInteraction, scheduleViewport, size.height, size.width],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .runOnJS(true)
        .onStart(() => {
          onUserInteraction?.();
          gestureStartRef.current = viewportRef.current;
        })
        .onUpdate((event) => {
          const start = gestureStartRef.current;
          const scale = clampScale(start.scale * event.scale);
          const centerX = size.width / 2;
          const centerY = size.height / 2;
          const contentOffsetX = (event.focalX - centerX - start.x) / start.scale;
          const contentOffsetY = (event.focalY - centerY - start.y) / start.scale;

          scheduleViewport({
            scale,
            x: clampTranslation(
              event.focalX - centerX - scale * contentOffsetX,
              size.width,
              scale,
            ),
            y: clampTranslation(
              event.focalY - centerY - scale * contentOffsetY,
              size.height,
              scale,
            ),
          });
        }),
    [onUserInteraction, scheduleViewport, size.height, size.width],
  );

  // Pinch and single-finger pan must be able to run together. Exclusive made a
  // pinch block panning until every finger was lifted.
  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, panGesture),
    [panGesture, pinchGesture],
  );

  const mapTransform = useMemo(() => {
    const centerX = size.width / 2;
    const centerY = size.height / 2;
    return `translate(${centerX + viewport.x}, ${centerY + viewport.y}) scale(${viewport.scale}) translate(${-centerX}, ${-centerY})`;
  }, [size.height, size.width, viewport]);

  if (size.width === 0 || size.height === 0) {
    return (
      <View
        style={[styles.container, { backgroundColor: theme.mapWater }]}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          handleLayout(width, height);
        }}
      />
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: theme.mapWater }]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        handleLayout(width, height);
      }}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.gestureSurface} collapsable={false}>
          <Svg width={size.width} height={size.height} accessibilityLabel="Map of Pakistan">
            <G transform={mapTransform}>
              {/* Solid province fills sit under the raster. If a device ever
                  fails to decode the image, the map still has its land shape. */}
              {geography.provinces.map((province, index) => (
                <Path
                  key={`fill-${province.id}`}
                  d={province.paths.join(' ')}
                  fill={index % 2 === 0 ? theme.mapLand : theme.mapLandAlt}
                  fillRule="evenodd"
                  stroke="none"
                />
              ))}

              <SvgImage
                href={TERRAIN_IMAGES[activeLayer.id]}
                x={terrain.x}
                y={terrain.y}
                width={terrain.width}
                height={terrain.height}
                preserveAspectRatio="none"
              />
              {isDark ? (
                <Rect
                  x={terrain.x}
                  y={terrain.y}
                  width={terrain.width}
                  height={terrain.height}
                  fill={theme.background}
                  opacity={0.34}
                />
              ) : null}

              {/* Contours are drawn in the same transformed group as the
                  raster. Never use vectorEffect here: Android resets the SVG
                  canvas matrix for non-scaling strokes, which leaves contours
                  stuck in place while the map pans. */}
              <G
                transform={`translate(${terrain.x}, ${terrain.y}) scale(${contourScaleX}, ${contourScaleY})`}
                pointerEvents="none">
                {contourLevels.filter((level) => level.index || level.major).map((level) => (
                  <Path
                    key={`contour-halo-${level.m}`}
                    d={level.d}
                    fill="none"
                    stroke={theme.background}
                    strokeWidth={
                      ((level.index ? 1.35 : 0.9) + 1.1) /
                      viewport.scale /
                      contourScaleX
                    }
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={level.index ? 0.45 : 0.25}
                  />
                ))}
                {contourLevels.map((level) => (
                  <Path
                    key={`contour-${level.m}`}
                    d={level.d}
                    fill="none"
                    stroke={level.index ? theme.mapContourStrong : theme.mapContour}
                    strokeWidth={
                      (level.index ? 1.35 : level.major ? 0.9 : 0.6) /
                      viewport.scale /
                      contourScaleX
                    }
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={level.index ? 0.85 : level.major ? 0.65 : 0.4}
                  />
                ))}
              </G>

              <G pointerEvents="none">
                {contourLabels.map((label, index) => {
                  const labelWidth = 32 / viewport.scale;
                  const labelHeight = 14 / viewport.scale;
                  return (
                    <G
                      key={`contour-label-${label.m}-${index}`}
                      transform={`translate(${
                        terrain.x + (label.x / activeContours.width) * terrain.width
                      }, ${
                        terrain.y + (label.y / activeContours.height) * terrain.height
                      }) rotate(${label.angle})`}>
                      <Rect
                        x={-labelWidth / 2}
                        y={-labelHeight / 2}
                        width={labelWidth}
                        height={labelHeight}
                        rx={2 / viewport.scale}
                        fill={theme.card}
                        opacity={0.86}
                      />
                      <SvgText
                        x={0}
                        y={labelHeight / 2 - 3.4 / viewport.scale}
                        fill={theme.mapContourStrong}
                        fontSize={10.5 / viewport.scale}
                        fontWeight="700"
                        textAnchor="middle">
                        {label.m}
                      </SvgText>
                    </G>
                  );
                })}
              </G>

              {geography.provinces.map((province) => (
                <Path
                  key={`border-${province.id}`}
                  d={province.paths.join(' ')}
                  fill="none"
                  fillRule="evenodd"
                  stroke={theme.mapBorder}
                  strokeWidth={0.8 / viewport.scale}
                  strokeLinejoin="round"
                />
              ))}
              {geography.outline.map((path, index) => (
                <Path
                  key={`outline-${index}`}
                  d={path}
                  fill="none"
                  stroke={theme.mapBorder}
                  strokeWidth={1.2 / viewport.scale}
                  strokeLinejoin="round"
                />
              ))}
            </G>

            {focusMarker ? (
              <G pointerEvents="none">
                <Circle
                  cx={focusMarker.x}
                  cy={focusMarker.y}
                  r={13}
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
                <Circle cx={focusMarker.x} cy={focusMarker.y} r={3} fill={theme.accent} />
                <SvgText
                  x={focusMarker.x}
                  y={focusMarker.y - 36}
                  fill={theme.mapLabel}
                  fontSize={12}
                  fontWeight="600"
                  textAnchor="middle">
                  {markerLabel(focusMarker.label)}
                </SvgText>
              </G>
            ) : null}
          </Svg>
        </View>
      </GestureDetector>

      <View style={styles.markerLayer} pointerEvents="box-none">
        {visibleClusters.map((cluster) => {
          const radius = operatorMarkerRadius(cluster.weight);
          const isSelected = selectedClusterKey === cluster.key;
          const showLabel = clusterLabelKeys.has(cluster.key);
          const label = markerLabel(
            cluster.cities.length === 1 ? cluster.title : `${cluster.cities.length} cities`,
          );

          return (
            <View
              key={cluster.key}
              style={[styles.markerWrapper, { left: cluster.x - 75, top: cluster.y - radius }]}
              pointerEvents="box-none">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${cluster.title}, ${cluster.weight} operators`}
                hitSlop={12}
                onPress={() => {
                  setSelectedClusterKey(cluster.key);
                  setSelectedRepeaterId(null);
                  onSelectOperators({
                    title: cluster.title,
                    subtitle: cluster.subtitle,
                    operators: cluster.operators,
                    coordinate: cluster.coordinate,
                  });
                }}
                style={({ pressed }) => [
                  styles.clusterMarker,
                  {
                    width: radius * 2,
                    height: radius * 2,
                    borderRadius: radius,
                    backgroundColor: theme.brand,
                    borderColor: isSelected ? theme.accent : theme.card,
                    borderWidth: isSelected ? 2.5 : 1.5,
                  },
                  pressed && styles.markerPressed,
                ]}>
                <ThemedText
                  type="smallBold"
                  style={[
                    styles.clusterCount,
                    { color: theme.onBrand, fontSize: cluster.weight > 9 ? 13 : 14 },
                  ]}>
                  {cluster.weight}
                </ThemedText>
              </Pressable>
              {showLabel ? (
                <View
                  style={[styles.clusterLabelAbove, { bottom: radius * 2 + 12 }]}
                  pointerEvents="none">
                  <View style={[
                    styles.markerLabel,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}>
                    <ThemedText
                      type="caption"
                      style={[styles.markerLabelText, { color: theme.mapLabel }]}>
                      {label}
                    </ThemedText>
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}

        {visibleRepeaterMarkers.map(({ repeater, x, y }) => {
          const isSelected = selectedRepeaterId === repeater.id;
          const liveEntry = findRepeaterActivity(activity, repeater.id);
          const isActive = liveEntry?.status === 'active';
          const showLabel = repeaterLabelIds.has(repeater.id);

          return (
            <View
              key={repeater.id}
              style={[styles.markerWrapper, { left: x - 75, top: y - 13 }]}
              pointerEvents="box-none">
              <View style={styles.repeaterMarkerWrap} pointerEvents="box-none">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${repeater.callsign} repeater, ${formatFrequency(
                    repeater.outputFrequencyMHz,
                  )}`}
                  hitSlop={12}
                  onPress={() => {
                    setSelectedRepeaterId(repeater.id);
                    setSelectedClusterKey(null);
                    onSelectRepeater(repeater);
                  }}
                  style={({ pressed }) => [
                    styles.repeaterMarker,
                    {
                      backgroundColor: theme.accent,
                      borderColor: isSelected ? theme.text : theme.card,
                      borderWidth: isSelected ? 2.5 : 1.5,
                    },
                    pressed && styles.markerPressed,
                  ]}>
                  <ThemedText
                    type="caption"
                    style={[styles.repeaterLetter, { color: theme.onBrand }]}>
                    R
                  </ThemedText>
                </Pressable>
                {isActive ? (
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: theme.success, borderColor: theme.card },
                    ]}
                    pointerEvents="none"
                  />
                ) : null}
              </View>
              {showLabel ? (
                <View
                  style={[
                    styles.markerLabel,
                    styles.repeaterLabelBelow,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}
                  pointerEvents="none">
                  <ThemedText
                    type="caption"
                    style={[styles.markerLabelText, { color: theme.accent }]}>
                    {markerLabel(repeater.callsign)}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {cityLabels.map((city) => (
        <View
          key={`dot-${city.name}`}
          style={[
            styles.cityDot,
            { left: city.x - 2, top: city.anchorY - 2, backgroundColor: theme.mapLabel },
          ]}
          pointerEvents="none"
        />
      ))}

      {cityLabels.map((city) => (
        <View
          key={city.name}
          style={[styles.cityLabel, { left: city.x - 60, top: city.y - 8 }]}
          pointerEvents="none">
          <View
            style={[
              styles.cityLabelPill,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}>
            <ThemedText type="caption" themeColor="mapLabel" style={styles.cityLabelText}>
              {city.name}
            </ThemedText>
          </View>
        </View>
      ))}

      {userMarker ? (
        <View
          style={[styles.userLocation, { left: userMarker.x - 20, top: userMarker.y - 20 }]}
          pointerEvents="none">
          <View style={[styles.userLocationHalo, { backgroundColor: theme.mapUser }]} />
          <View
            style={[
              styles.userLocationDot,
              { backgroundColor: theme.mapUser, borderColor: theme.card },
            ]}
          />
        </View>
      ) : null}

      <MapControls
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onReset={resetViewport}
      />

      <MapLegend contourInterval={contourInterval} />
      {scaleBar ? (
        <View style={styles.scaleBar} pointerEvents="none">
          <View style={[styles.scaleLine, { width: scaleBar.width, backgroundColor: theme.mapLabel }]} />
          <ThemedText type="caption" themeColor="mapLabel">
            {scaleBar.label}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  gestureSurface: {
    flex: 1,
  },
  repeaterLabelBelow: {
    marginTop: 3,
  },
  markerLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  markerWrapper: {
    position: 'absolute',
    width: 150,
    alignItems: 'center',
  },
  clusterMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterCount: {
    fontWeight: '700',
    lineHeight: 16,
  },
  markerPressed: {
    opacity: 0.7,
  },
  clusterLabelAbove: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  markerLabel: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  markerLabelText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  repeaterMarkerWrap: {
    width: 26,
    height: 26,
  },
  repeaterMarker: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeaterLetter: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  liveDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  cityLabel: {
    position: 'absolute',
    width: 120,
    alignItems: 'center',
  },
  cityDot: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    opacity: 0.85,
  },
  cityLabelPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.9,
  },
  cityLabelText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
  },
  userLocation: {
    position: 'absolute',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userLocationHalo: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    opacity: 0.22,
  },
  userLocationDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
  },
  scaleBar: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    alignItems: 'flex-end',
    gap: 3,
  },
  scaleLine: {
    height: 2,
    borderRadius: 1,
    width: 64,
  },
});
