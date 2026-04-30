import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GraphNode } from "../lib/types";
import { focusFalloff } from "../lib/viz";

interface NodeCloudProps {
  nodes: GraphNode[];
  highlightedIds: Set<number> | null;
  onHover: (node: GraphNode | null) => void;
  onClick: (node: GraphNode) => void;
  opacity?: number;
  /** World-space focus point. Null disables radial focus. */
  focusCenter?: THREE.Vector3 | null;
  /** Radius (world units) of the always-bright zone around focusCenter. */
  focusRadius?: number;
  /** Exponent shape for the falloff (1 linear, 2 ease-out). */
  focusFalloffExp?: number;
}

export function NodeCloud({
  nodes,
  highlightedIds,
  onHover,
  onClick,
  opacity = 1.0,
  focusCenter = null,
  focusRadius = 0,
  focusFalloffExp = 2,
}: NodeCloudProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const tempObj = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  /* Stable focus key so useMemo only re-runs when the focus actually moves. */
  const focusKey = focusCenter
    ? `${focusCenter.x.toFixed(1)},${focusCenter.y.toFixed(1)},${focusCenter.z.toFixed(1)}`
    : "none";

  /* Build instance color attributes — dim non-highlighted nodes, then apply
   * radial focus falloff so distant nodes recede. Highlighted nodes are
   * exempt from the falloff (they should always read clearly). */
  const colors = useMemo(() => {
    const arr = new Float32Array(nodes.length * 3);
    const hasHighlight = highlightedIds && highlightedIds.size > 0;
    const focusActive = focusCenter !== null && focusRadius > 0;
    const fcx = focusCenter?.x ?? 0;
    const fcy = focusCenter?.y ?? 0;
    const fcz = focusCenter?.z ?? 0;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      tempColor.set(n.color);
      const isHL = hasHighlight && highlightedIds.has(n.id);

      if (hasHighlight && !isHL) {
        tempColor.multiplyScalar(0.15);
      } else {
        /* Boost above 1.0 so bloom picks up the excess as glow corona.
         * Hotter stars (white/blue) get a stronger boost = brighter halo. */
        const brightness = (tempColor.r + tempColor.g + tempColor.b) / 3;
        const boost = 1.2 + brightness * 0.8; /* 1.2x for red, 2.0x for white */
        tempColor.multiplyScalar(boost);
      }

      if (focusActive && !isHL) {
        const dx = n.x - fcx;
        const dy = n.y - fcy;
        const dz = n.z - fcz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const k = focusFalloff(d, focusRadius, focusFalloffExp);
        tempColor.multiplyScalar(k);
      }

      arr[i * 3] = tempColor.r * opacity;
      arr[i * 3 + 1] = tempColor.g * opacity;
      arr[i * 3 + 2] = tempColor.b * opacity;
    }
    return arr;
    /* focusCenter intentionally omitted — focusKey is its stable proxy. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, highlightedIds, tempColor, opacity, focusKey, focusRadius, focusFalloffExp]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const hasHighlight = highlightedIds && highlightedIds.size > 0;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      tempObj.position.set(n.x, n.y, n.z);
      const isHighlighted = !hasHighlight || highlightedIds.has(n.id);
      const s = n.size * (isHighlighted ? 0.5 : 0.2);
      tempObj.scale.set(s, s, s);
      tempObj.updateMatrix();
      mesh.setMatrixAt(i, tempObj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, nodes.length]}
      frustumCulled={false}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (e.instanceId !== undefined && e.instanceId < nodes.length) {
          onHover(nodes[e.instanceId]);
        }
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.instanceId !== undefined && e.instanceId < nodes.length) {
          onClick(nodes[e.instanceId]);
        }
      }}
    >
      <sphereGeometry args={[1, 32, 24]} />
      <meshBasicMaterial vertexColors toneMapped={false} />
      <instancedBufferAttribute
        attach="geometry-attributes-color"
        args={[colors, 3]}
      />
    </instancedMesh>
  );
}
