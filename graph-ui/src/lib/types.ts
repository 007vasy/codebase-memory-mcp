/* Graph data types matching the C layout3d.c JSON output */

export interface GraphNode {
  id: number;
  x: number;
  y: number;
  z: number;
  label: string;
  name: string;
  file_path?: string;
  size: number;
  color: string;
}

export interface GraphEdge {
  source: number;
  target: number;
  type: string;
}

export interface LinkedProject {
  project: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  offset: { x: number; y: number; z: number };
  cross_edges: GraphEdge[];
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  total_nodes: number;
  linked_projects?: LinkedProject[];
}

export interface Project {
  name: string;
  root_path: string;
  indexed_at: string;
}

export interface SchemaInfo {
  node_labels: { label: string; count: number }[];
  edge_types: { type: string; count: number }[];
  total_nodes: number;
  total_edges: number;
}

export type TabId = "graph" | "stats" | "control";

/* User-tunable 3D visualisation settings — persisted to localStorage. */
export interface VizSettings {
  /** THREE.FogExp2 density. 0 disables fog. Typical range 0..0.005. */
  fogDensity: number;
  /** World-space radius around the focus center within which nodes stay
   *  fully bright. Past this, focusFalloff() dims them toward `focusFloor`.
   *  0 disables radial focus (only the explicit highlight set dims). */
  focusRadius: number;
  /** Exponent shape for focus falloff (1 = linear, 2 = ease-out, 3+ = sharp). */
  focusFalloff: number;
  /** 0..1 pull of each edge's bezier control point toward the cluster/scene
   *  centroid. 0 = straight lines (today's behavior), 1 = max bend. */
  bundlingStrength: number;
  /** Polyline segment count per edge. 1 = straight (no curve sampling). */
  edgeSegments: number;
  /** When true, rerun a client-side 3D force simulation over the server's
   *  layout so nodes spread evenly in z (server output is near-2D). */
  force3D: boolean;
}

export interface ProcessInfo {
  pid: number;
  cpu: number;
  rss_mb: number;
  elapsed: string;
  command: string;
  is_self: boolean;
}
