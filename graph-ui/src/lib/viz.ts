/* Pure 3D viz helpers — no `three` runtime imports so they're trivially
 * testable in plain node/jsdom. Components in graph-ui/src/components/
 * import these and feed the results into THREE BufferGeometry / colors. */

export type Vec3 = readonly [number, number, number];

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function distance(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Quadratic Bezier sampled at `segments+1` evenly-spaced t values in [0,1].
 *  Returns `segments+1` points: p[0]=p0, p[segments]=p2, mid=blend of all three. */
export function quadraticBezierPoints(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  segments: number,
): Vec3[] {
  if (segments < 1) {
    return [
      [p0[0], p0[1], p0[2]],
      [p2[0], p2[1], p2[2]],
    ];
  }
  const out: Vec3[] = new Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const a = u * u;
    const b = 2 * u * t;
    const c = t * t;
    out[i] = [
      a * p0[0] + b * p1[0] + c * p2[0],
      a * p0[1] + b * p1[1] + c * p2[1],
      a * p0[2] + b * p1[2] + c * p2[2],
    ];
  }
  return out;
}

/** Compute the bezier control point for an edge by lerping the segment
 *  midpoint toward an attractor (scene or cluster centroid).
 *  beta=0 → straight line (mid stays at midpoint).
 *  beta=1 → maximum bend (control sits exactly on the attractor). */
export function computeBundleControl(
  p0: Vec3,
  p2: Vec3,
  attractor: Vec3,
  beta: number,
): Vec3 {
  const mid: Vec3 = [
    (p0[0] + p2[0]) * 0.5,
    (p0[1] + p2[1]) * 0.5,
    (p0[2] + p2[2]) * 0.5,
  ];
  return lerp(mid, attractor, beta);
}

/** Smooth radial focus boost.
 *  Returns ~1 inside `radius`, falls toward `floor` outside.
 *  The transition uses an ease-out cubic so it matches CameraAnimator's feel.
 *  `falloffExp` widens (>1) or sharpens (<1) the falloff tail. */
export function focusFalloff(
  d: number,
  radius: number,
  falloffExp: number,
  floor = 0.15,
): number {
  if (radius <= 0) return 1;
  if (d <= radius) return 1;
  /* normalized distance past the radius, scaled by radius itself so a
   * cluster radius of 500 doesn't suddenly make every node "far". */
  const x = Math.min(1, (d - radius) / (radius * 2));
  const eased = 1 - Math.pow(1 - x, Math.max(0.01, falloffExp));
  return floor + (1 - floor) * (1 - eased);
}

/** Mean position of a set of points. Returns [0,0,0] for an empty list. */
export function computeCentroid(points: readonly Vec3[]): Vec3 {
  const n = points.length;
  if (n === 0) return [0, 0, 0];
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    x += points[i][0];
    y += points[i][1];
    z += points[i][2];
  }
  return [x / n, y / n, z / n];
}

/** Group points by a string key (e.g. file_path → top-2 dirs) and compute
 *  the centroid of each group. Returns Map<key, centroid>. */
export function computeClusterCentroids<T>(
  items: readonly T[],
  positionOf: (t: T) => Vec3,
  keyOf: (t: T) => string,
): Map<string, Vec3> {
  const sums = new Map<string, [number, number, number, number]>();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const k = keyOf(it);
    if (!k) continue;
    const p = positionOf(it);
    const cur = sums.get(k);
    if (cur) {
      cur[0] += p[0];
      cur[1] += p[1];
      cur[2] += p[2];
      cur[3]++;
    } else {
      sums.set(k, [p[0], p[1], p[2], 1]);
    }
  }
  const out = new Map<string, Vec3>();
  for (const [k, [x, y, z, n]] of sums) {
    out.set(k, [x / n, y / n, z / n]);
  }
  return out;
}

/** Top-2 directory prefix of a path. Mirrors the cluster-key heuristic
 *  in EdgeLines.tsx so highlighting and bundling stay consistent. */
export function clusterKeyFromPath(fp: string | undefined): string {
  if (!fp) return "";
  const parts = fp.split("/");
  return parts.slice(0, Math.min(2, parts.length)).join("/");
}
