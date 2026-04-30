/* Minimal ambient types for d3-force-3d (the package ships none).
 * We only need the API surface used by useForce3DLayout. */
declare module "d3-force-3d" {
  export interface Force3DSimNode {
    x?: number;
    y?: number;
    z?: number;
    vx?: number;
    vy?: number;
    vz?: number;
    fx?: number | null;
    fy?: number | null;
    fz?: number | null;
    index?: number;
    [key: string]: unknown;
  }

  export interface Force3DSimLink {
    source: number | Force3DSimNode;
    target: number | Force3DSimNode;
    [key: string]: unknown;
  }

  export interface Simulation<N extends Force3DSimNode> {
    tick(iterations?: number): this;
    stop(): this;
    restart(): this;
    alpha(): number;
    alpha(value: number): this;
    alphaMin(): number;
    alphaMin(value: number): this;
    alphaDecay(): number;
    alphaDecay(value: number): this;
    velocityDecay(): number;
    velocityDecay(value: number): this;
    nodes(): N[];
    nodes(nodes: N[]): this;
    force(name: string): unknown;
    force(name: string, force: unknown): this;
    on(typenames: string, listener: (() => void) | null): this;
  }

  export function forceSimulation<N extends Force3DSimNode>(
    nodes?: N[],
    numDimensions?: number,
  ): Simulation<N>;

  export interface ManyBodyForce {
    strength(): number | ((d: Force3DSimNode, i: number) => number);
    strength(value: number | ((d: Force3DSimNode, i: number) => number)): this;
    distanceMin(): number;
    distanceMin(value: number): this;
    distanceMax(): number;
    distanceMax(value: number): this;
    theta(): number;
    theta(value: number): this;
  }
  export function forceManyBody(): ManyBodyForce;

  export interface LinkForce<L extends Force3DSimLink> {
    links(): L[];
    links(value: L[]): this;
    distance(): number | ((d: L, i: number, links: L[]) => number);
    distance(value: number | ((d: L, i: number, links: L[]) => number)): this;
    strength(): number | ((d: L, i: number, links: L[]) => number);
    strength(value: number | ((d: L, i: number, links: L[]) => number)): this;
    iterations(): number;
    iterations(value: number): this;
    id(): (d: Force3DSimNode) => number | string;
    id(accessor: (d: Force3DSimNode) => number | string): this;
  }
  export function forceLink<L extends Force3DSimLink>(links?: L[]): LinkForce<L>;

  export interface CenterForce {
    x(): number;
    x(value: number): this;
    y(): number;
    y(value: number): this;
    z(): number;
    z(value: number): this;
    strength(): number;
    strength(value: number): this;
  }
  export function forceCenter(x?: number, y?: number, z?: number): CenterForce;

  export interface CollideForce {
    radius(): number | ((d: Force3DSimNode, i: number) => number);
    radius(value: number | ((d: Force3DSimNode, i: number) => number)): this;
    strength(): number;
    strength(value: number): this;
    iterations(): number;
    iterations(value: number): this;
  }
  export function forceCollide(
    radius?: number | ((d: Force3DSimNode, i: number) => number),
  ): CollideForce;
}
