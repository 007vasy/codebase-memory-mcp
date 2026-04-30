import { describe, it, expect } from "vitest";
import {
  type Vec3,
  quadraticBezierPoints,
  computeBundleControl,
  focusFalloff,
  computeCentroid,
  computeClusterCentroids,
  clusterKeyFromPath,
  distance,
  lerp,
} from "./viz";

const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
const closeVec = (a: Vec3, b: Vec3, eps = 1e-9) =>
  close(a[0], b[0], eps) && close(a[1], b[1], eps) && close(a[2], b[2], eps);

describe("quadraticBezierPoints", () => {
  const p0: Vec3 = [0, 0, 0];
  const p1: Vec3 = [10, 20, 0];
  const p2: Vec3 = [20, 0, 0];

  it("emits segments+1 points", () => {
    expect(quadraticBezierPoints(p0, p1, p2, 1)).toHaveLength(2);
    expect(quadraticBezierPoints(p0, p1, p2, 6)).toHaveLength(7);
    expect(quadraticBezierPoints(p0, p1, p2, 12)).toHaveLength(13);
  });

  it("starts at p0 and ends at p2", () => {
    const pts = quadraticBezierPoints(p0, p1, p2, 8);
    expect(closeVec(pts[0], p0)).toBe(true);
    expect(closeVec(pts[pts.length - 1], p2)).toBe(true);
  });

  it("at t=0.5 produces (p0 + 2*p1 + p2)/4", () => {
    const pts = quadraticBezierPoints(p0, p1, p2, 2);
    /* segments=2 → indices [0, mid, end], mid is t=0.5 */
    const expectedMid: Vec3 = [
      (p0[0] + 2 * p1[0] + p2[0]) / 4,
      (p0[1] + 2 * p1[1] + p2[1]) / 4,
      (p0[2] + 2 * p1[2] + p2[2]) / 4,
    ];
    expect(closeVec(pts[1], expectedMid)).toBe(true);
  });

  it("collapses to straight segment when control == midpoint", () => {
    const mid: Vec3 = [10, 0, 0];
    const pts = quadraticBezierPoints(p0, mid, [20, 0, 0], 4);
    /* All y, z must stay at 0 since p0,mid,p2 are colinear on x-axis */
    for (const p of pts) {
      expect(close(p[1], 0)).toBe(true);
      expect(close(p[2], 0)).toBe(true);
    }
  });

  it("falls back to a 2-point line when segments<1", () => {
    expect(quadraticBezierPoints(p0, p1, p2, 0)).toHaveLength(2);
  });
});

describe("computeBundleControl", () => {
  const p0: Vec3 = [0, 0, 0];
  const p2: Vec3 = [10, 0, 0];
  const attractor: Vec3 = [5, 100, 0];

  it("beta=0 returns the segment midpoint exactly", () => {
    expect(closeVec(computeBundleControl(p0, p2, attractor, 0), [5, 0, 0])).toBe(true);
  });

  it("beta=1 returns the attractor exactly", () => {
    expect(closeVec(computeBundleControl(p0, p2, attractor, 1), attractor)).toBe(true);
  });

  it("beta=0.5 sits halfway between midpoint and attractor", () => {
    const ctrl = computeBundleControl(p0, p2, attractor, 0.5);
    expect(closeVec(ctrl, [5, 50, 0])).toBe(true);
  });
});

describe("focusFalloff", () => {
  it("returns 1 inside radius", () => {
    expect(focusFalloff(0, 100, 2)).toBe(1);
    expect(focusFalloff(50, 100, 2)).toBe(1);
    expect(focusFalloff(100, 100, 2)).toBe(1);
  });

  it("monotonically decreases past the radius", () => {
    const a = focusFalloff(150, 100, 2);
    const b = focusFalloff(200, 100, 2);
    const c = focusFalloff(280, 100, 2);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it("clamps to floor far past radius", () => {
    const floor = 0.15;
    /* Past radius*3 the normalized x saturates at 1 → eased=1 → returns floor. */
    expect(focusFalloff(10_000, 100, 2, floor)).toBeCloseTo(floor, 9);
  });

  it("radius<=0 disables the falloff (always 1)", () => {
    expect(focusFalloff(1000, 0, 2)).toBe(1);
    expect(focusFalloff(1000, -50, 2)).toBe(1);
  });
});

describe("computeCentroid", () => {
  it("empty list returns origin", () => {
    expect(closeVec(computeCentroid([]), [0, 0, 0])).toBe(true);
  });

  it("single point returns that point", () => {
    expect(closeVec(computeCentroid([[3, -7, 11]]), [3, -7, 11])).toBe(true);
  });

  it("mean of three points", () => {
    const pts: Vec3[] = [
      [0, 0, 0],
      [3, 0, 0],
      [0, 6, 9],
    ];
    expect(closeVec(computeCentroid(pts), [1, 2, 3])).toBe(true);
  });
});

describe("computeClusterCentroids", () => {
  type N = { id: number; pos: Vec3; cluster: string };
  const nodes: N[] = [
    { id: 1, pos: [0, 0, 0], cluster: "src/store" },
    { id: 2, pos: [10, 0, 0], cluster: "src/store" },
    { id: 3, pos: [0, 100, 0], cluster: "src/ui" },
    { id: 4, pos: [0, 0, 0], cluster: "" }, // empty key skipped
  ];

  it("computes the per-cluster mean and skips empty keys", () => {
    const c = computeClusterCentroids(
      nodes,
      (n) => n.pos,
      (n) => n.cluster,
    );
    expect(c.size).toBe(2);
    expect(closeVec(c.get("src/store")!, [5, 0, 0])).toBe(true);
    expect(closeVec(c.get("src/ui")!, [0, 100, 0])).toBe(true);
    expect(c.has("")).toBe(false);
  });
});

describe("clusterKeyFromPath", () => {
  it("returns the top-2 segments joined by /", () => {
    expect(clusterKeyFromPath("src/store/store.c")).toBe("src/store");
    expect(clusterKeyFromPath("graph-ui/src/components/NodeCloud.tsx")).toBe("graph-ui/src");
  });

  it("returns the path itself when only one segment", () => {
    expect(clusterKeyFromPath("README.md")).toBe("README.md");
  });

  it("returns empty string for undefined", () => {
    expect(clusterKeyFromPath(undefined)).toBe("");
  });
});

describe("vector helpers (sanity)", () => {
  it("distance is symmetric and zero for equal points", () => {
    expect(distance([1, 2, 3], [1, 2, 3])).toBe(0);
    expect(distance([0, 0, 0], [3, 4, 0])).toBe(5);
  });

  it("lerp endpoints are exact", () => {
    expect(closeVec(lerp([0, 0, 0], [10, 20, 30], 0), [0, 0, 0])).toBe(true);
    expect(closeVec(lerp([0, 0, 0], [10, 20, 30], 1), [10, 20, 30])).toBe(true);
  });
});
