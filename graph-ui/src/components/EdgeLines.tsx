import { useMemo } from "react";
import * as THREE from "three";
import type { GraphNode, GraphEdge } from "../lib/types";
import {
  type Vec3,
  clusterKeyFromPath,
  computeBundleControl,
  computeCentroid,
  computeClusterCentroids,
  quadraticBezierPoints,
} from "../lib/viz";

interface EdgeLinesProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  highlightedIds: Set<number> | null;
  opacity?: number;
  /** 0..1 — pull each edge's bezier control point toward its cluster (or
   *  scene) centroid. 0 = straight lines (legacy behavior). */
  bundlingStrength?: number;
  /** Polyline segment count per edge. 1 = straight. Default 6. */
  edgeSegments?: number;
}

function getClusterKey(fp?: string): string {
  return clusterKeyFromPath(fp);
}

/* Edge type → color (matches the filter panel) */
const EDGE_TYPE_COLORS: Record<string, string> = {
  CALLS: "#1DA27E",
  IMPORTS: "#3b82f6",
  DEFINES: "#a855f7",
  DEFINES_METHOD: "#a855f7",
  CONTAINS_FILE: "#22c55e",
  CONTAINS_FOLDER: "#22c55e",
  CONTAINS_PACKAGE: "#22c55e",
  HANDLES: "#eab308",
  IMPLEMENTS: "#f97316",
  HTTP_CALLS: "#e11d48",
  ASYNC_CALLS: "#ec4899",
  MEMBER_OF: "#64748b",
  TESTS_FILE: "#06b6d4",
};

const DEFAULT_EDGE_COLOR = "#1C8585";

export function EdgeLines({
  nodes,
  edges,
  highlightedIds,
  opacity = 1.0,
  bundlingStrength = 0,
  edgeSegments = 1,
}: EdgeLinesProps) {
  const geometry = useMemo(() => {
    const idMap = new Map<number, number>();
    for (let i = 0; i < nodes.length; i++) {
      idMap.set(nodes[i].id, i);
    }

    const hasHighlight = highlightedIds && highlightedIds.size > 0;

    /* Curve sampling: each edge becomes a polyline of `segments` line
     * subsegments → 2*segments vertices per edge.
     * segments=1 reproduces the legacy single-segment behavior exactly. */
    const segments = Math.max(1, Math.floor(edgeSegments));
    const beta = Math.max(0, Math.min(1, bundlingStrength));
    const stride = segments * 2 * 3; /* floats per edge in positions/colors */

    /* Compute attractors when bundling is enabled. Per-cluster centroid
     * if both endpoints share a cluster key; scene centroid otherwise. */
    const useBundling = beta > 0;
    let sceneCentroid: Vec3 = [0, 0, 0];
    let clusterCentroids: Map<string, Vec3> = new Map();
    if (useBundling) {
      sceneCentroid = computeCentroid(
        nodes.map<Vec3>((n) => [n.x, n.y, n.z]),
      );
      clusterCentroids = computeClusterCentroids(
        nodes,
        (n) => [n.x, n.y, n.z] as Vec3,
        (n) => getClusterKey(n.file_path),
      );
    }

    const positions = new Float32Array(edges.length * stride);
    const colors = new Float32Array(edges.length * stride);
    let validCount = 0;

    /* Reused scratch — sphere/Color allocations are expensive in hot loops. */
    const edgeColor = new THREE.Color();

    for (const edge of edges) {
      const si = idMap.get(edge.source);
      const ti = idMap.get(edge.target);
      if (si === undefined || ti === undefined) continue;

      const s = nodes[si];
      const t = nodes[ti];

      const sHL = !hasHighlight || highlightedIds.has(s.id);
      const tHL = !hasHighlight || highlightedIds.has(t.id);
      if (hasHighlight && !sHL && !tHL) continue;

      const sCluster = getClusterKey(s.file_path);
      const tCluster = getClusterKey(t.file_path);
      const sameCluster = sCluster === tCluster;

      /* Intensity based on cluster membership and highlight.
       * With additive blending + dark background, these glow nicely. */
      let intensity = sameCluster ? 0.25 : 0.06;
      if (hasHighlight) {
        intensity = sHL && tHL ? 0.5 : 0.04;
      }

      /* Compute polyline points along a quadratic bezier. The control
       * point is pulled toward the cluster centroid (when both endpoints
       * share a cluster) or the scene centroid, by `beta`. */
      const p0: Vec3 = [s.x, s.y, s.z];
      const p2: Vec3 = [t.x, t.y, t.z];
      let pts: Vec3[];
      if (useBundling && segments > 1) {
        const attractor =
          (sameCluster && clusterCentroids.get(sCluster)) || sceneCentroid;
        const ctrl = computeBundleControl(p0, p2, attractor, beta);
        pts = quadraticBezierPoints(p0, ctrl, p2, segments);
      } else if (segments > 1) {
        /* No bundling but want curve sampling: control = midpoint → straight. */
        pts = quadraticBezierPoints(
          p0,
          [(s.x + t.x) * 0.5, (s.y + t.y) * 0.5, (s.z + t.z) * 0.5],
          p2,
          segments,
        );
      } else {
        pts = [p0, p2];
      }

      edgeColor.set(EDGE_TYPE_COLORS[edge.type] ?? DEFAULT_EDGE_COLOR);
      const cr = edgeColor.r * intensity;
      const cg = edgeColor.g * intensity;
      const cb = edgeColor.b * intensity;

      /* Emit `segments` line subsegments (pairs of vertices). */
      const base = validCount * stride;
      for (let i = 0; i < segments; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const off = base + i * 6;
        positions[off] = a[0];
        positions[off + 1] = a[1];
        positions[off + 2] = a[2];
        positions[off + 3] = b[0];
        positions[off + 4] = b[1];
        positions[off + 5] = b[2];
        colors[off] = cr;
        colors[off + 1] = cg;
        colors[off + 2] = cb;
        colors[off + 3] = cr;
        colors[off + 4] = cg;
        colors[off + 5] = cb;
      }
      validCount++;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(positions.slice(0, validCount * stride), 3),
    );
    geo.setAttribute(
      "color",
      new THREE.BufferAttribute(colors.slice(0, validCount * stride), 3),
    );
    return geo;
  }, [nodes, edges, highlightedIds, bundlingStrength, edgeSegments]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial
        vertexColors
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </lineSegments>
  );
}
