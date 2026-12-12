export type ScreenPoint = {
  key: string;
  x: number;
  y: number;
  weight: number;
};

export type ScreenCluster = {
  x: number;
  y: number;
  weight: number;
  members: ScreenPoint[];
};

/**
 * Greedy screen-space clustering for map labels and pins.
 *
 * Heavier points seed clusters first, so a large city absorbs nearby small
 * cities at low zoom levels. Callers should recompute this whenever the map
 * viewport changes.
 */
export function clusterScreenPoints(
  points: readonly ScreenPoint[],
  radius: number,
): ScreenCluster[] {
  if (radius <= 0) {
    return points.map((point) => ({
      x: point.x,
      y: point.y,
      weight: point.weight,
      members: [point],
    }));
  }

  const clusters: ScreenCluster[] = [];
  const sorted = [...points].sort(
    (left, right) => right.weight - left.weight || left.key.localeCompare(right.key),
  );

  for (const point of sorted) {
    const match = clusters.find(
      (cluster) => Math.hypot(cluster.x - point.x, cluster.y - point.y) <= radius,
    );

    if (!match) {
      clusters.push({ x: point.x, y: point.y, weight: point.weight, members: [point] });
      continue;
    }

    const totalWeight = match.weight + point.weight;
    match.x = (match.x * match.weight + point.x * point.weight) / totalWeight;
    match.y = (match.y * match.weight + point.y * point.weight) / totalWeight;
    match.weight = totalWeight;
    match.members.push(point);
  }

  return clusters;
}
