import { useEffect, useRef, useState } from "react";
import {
  forceSimulation,
  forceManyBody,
  forceLink,
  forceCenter,
  type Simulation,
} from "d3-force-3d";
import type { GraphData, GraphNode } from "../lib/types";

export interface Force3DResult {
  /** Live GraphData with simulation-driven positions. Same reference as
   *  the input when `enabled` is false. */
  data: GraphData | null;
  /** True while the simulation is still cooling down. */
  running: boolean;
  /** d3 alpha (1 → cold). Useful for a progress indicator. */
  alpha: number;
}

interface SimNode {
  /* d3-force-3d mutates these in place each tick. */
  index: number;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /* Carry-through for emit. */
  src: GraphNode;
  [key: string]: unknown;
}

interface SimLink {
  source: number;
  target: number;
  [key: string]: unknown;
}

/** Random point uniformly inside a sphere of given radius. */
function randomInSphere(r: number): [number, number, number] {
  const u = Math.random();
  const v = Math.random();
  const w = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const rr = r * Math.cbrt(w);
  return [
    rr * Math.sin(phi) * Math.cos(theta),
    rr * Math.sin(phi) * Math.sin(theta),
    rr * Math.cos(phi),
  ];
}

/** Run a 3D force-directed simulation client-side, advancing a few ticks
 *  per animation frame so the UI stays responsive on large graphs.
 *  When `enabled` is false, returns the raw data unchanged. */
export function useForce3DLayout(
  rawData: GraphData | null,
  enabled: boolean,
): Force3DResult {
  const [data, setData] = useState<GraphData | null>(rawData);
  const [running, setRunning] = useState(false);
  const [alpha, setAlpha] = useState(0);
  const rafRef = useRef<number | null>(null);
  const simRef = useRef<Simulation<SimNode> | null>(null);

  useEffect(() => {
    /* Always tear down a previous run before starting a new one. */
    const cleanup = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (simRef.current) {
        simRef.current.stop();
        simRef.current = null;
      }
    };
    cleanup();

    if (!rawData) {
      setData(null);
      setRunning(false);
      setAlpha(0);
      return cleanup;
    }
    if (!enabled) {
      setData(rawData);
      setRunning(false);
      setAlpha(0);
      return cleanup;
    }

    const n = rawData.nodes.length;
    if (n === 0) {
      setData(rawData);
      setRunning(false);
      setAlpha(0);
      return cleanup;
    }

    /* Initialize positions on a 3D shell so the sim doesn't start from a
     * pancake. Radius scales with sqrt(n) so density stays reasonable. */
    const radius = Math.max(400, Math.sqrt(n) * 25);
    const simNodes: SimNode[] = rawData.nodes.map((src, i) => {
      const [x, y, z] = randomInSphere(radius);
      return { index: i, x, y, z, src };
    });

    const idToIndex = new Map<number, number>();
    for (let i = 0; i < rawData.nodes.length; i++) {
      idToIndex.set(rawData.nodes[i].id, i);
    }
    const simLinks: SimLink[] = [];
    for (const e of rawData.edges) {
      const s = idToIndex.get(e.source);
      const t = idToIndex.get(e.target);
      if (s !== undefined && t !== undefined && s !== t) {
        simLinks.push({ source: s, target: t });
      }
    }

    /* Force tuning notes — chosen for readable layouts of ~1k–50k nodes:
     *  - Charge ∝ -(graph scale) so the cloud doesn't collapse.
     *  - Link distance roughly matches charge equilibrium distance.
     *  - Center keeps the COM near origin so the camera framing works. */
    const sim = forceSimulation<SimNode>(simNodes, 3)
      .force("charge", forceManyBody().strength(-30).theta(0.9).distanceMax(radius * 1.5))
      .force(
        "link",
        forceLink<SimLink>(simLinks).distance(35).strength(0.35).iterations(1),
      )
      .force("center", forceCenter(0, 0, 0).strength(0.05))
      .alpha(1)
      .alphaMin(0.02)
      .alphaDecay(0.025)
      .velocityDecay(0.45);

    simRef.current = sim;
    setRunning(true);
    setAlpha(1);

    const TICKS_PER_FRAME = 3;
    /* Throttle re-renders: don't emit a new array every frame, only every
     *  EMIT_EVERY frames. Keeps React reconciliation cost down on 25k nodes. */
    const EMIT_EVERY = 2;
    let frameCount = 0;

    const emit = () => {
      const positioned: GraphNode[] = simNodes.map((sn) => ({
        ...sn.src,
        x: sn.x,
        y: sn.y,
        z: sn.z,
      }));
      setData({
        nodes: positioned,
        edges: rawData.edges,
        total_nodes: rawData.total_nodes,
        linked_projects: rawData.linked_projects,
      });
    };

    const tick = () => {
      sim.tick(TICKS_PER_FRAME);
      frameCount++;
      const a = sim.alpha();
      if (a <= sim.alphaMin()) {
        emit();
        setAlpha(a);
        setRunning(false);
        rafRef.current = null;
        return;
      }
      if (frameCount % EMIT_EVERY === 0) {
        emit();
        setAlpha(a);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return cleanup;
  }, [rawData, enabled]);

  return { data, running, alpha };
}
