import { BUILDINGS } from "../buildings";
import type { RoomKind } from "./Rooms";
import { treeSpots } from "./Exterior";

/** Box obstacle (rot = rotation around Y) or round obstacle (r). Coordinates on the ground plane (x, z). */
export type Obstacle = { x: number; z: number; hw: number; hd: number; rot?: number } | { x: number; z: number; r: number };
/** A place where the character can do something (enter a building, open an object). */
export type Spot = { id: string; x: number; z: number; reach: number };
export type WalkWorld = {
  bounds: [number, number, number, number]; // minX, maxX, minZ, maxZ
  obstacles: Obstacle[];
  spots: Spot[];
  start: [number, number];
  startFacing: number;
  /** Camera offset from the character (x, y, z). */
  follow: [number, number, number];
};

const BODY = 0.25; // character radius

export function blocked(world: WalkWorld, x: number, z: number) {
  const [minX, maxX, minZ, maxZ] = world.bounds;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return true;
  for (const o of world.obstacles) {
    if ("r" in o) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + BODY) return true;
    } else {
      const c = Math.cos(-(o.rot ?? 0));
      const s = Math.sin(-(o.rot ?? 0));
      const dx = x - o.x;
      const dz = z - o.z;
      const lx = dx * c + dz * s;
      const lz = -dx * s + dz * c;
      if (Math.abs(lx) < o.hw + BODY && Math.abs(lz) < o.hd + BODY) return true;
    }
  }
  return false;
}

/** Nearest spot within reach, or null. */
export function nearestSpot(world: WalkWorld, x: number, z: number) {
  let best: Spot | null = null;
  let bestD = Infinity;
  for (const s of world.spots) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.reach && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

export function campusWorld(): WalkWorld {
  const obstacles: Obstacle[] = [{ x: 0, z: 0, r: 1.4 }];
  const spots: Spot[] = [];
  for (const b of BUILDINGS) {
    const [x, z] = b.position;
    const rot = Math.atan2(-x, -z);
    const [w, d] = b.size;
    if (b.style === "glass") obstacles.push({ x, z, r: w / 2 });
    else obstacles.push({ x, z, hw: w / 2, hd: d / 2, rot });
    if (b.style === "pavilion") obstacles.push({ x: x + Math.sin(rot) * (d / 2 + 1.5), z: z + Math.cos(rot) * (d / 2 + 1.5), hw: 1.2, hd: 0.35, rot });
    // the entrance faces the plaza (local +z)
    const front = (b.style === "glass" ? w / 2 : d / 2) + 0.75;
    spots.push({ id: b.id, x: x + Math.sin(rot) * front, z: z + Math.cos(rot) * front, reach: 1.5 });
  }
  for (const t of treeSpots()) obstacles.push({ x: t.p[0], z: t.p[2], r: 0.3 * t.s });
  return { bounds: [-16, 16, -12.5, 12.5], obstacles, spots, start: [-2.1, -2.2], startFacing: Math.PI, follow: [0, 6.2, 7.4] };
}

/** Rooms: furniture as boxes, objects as spots (in the same order as the room's hotspots). */
export function roomWorld(kind: RoomKind): WalkWorld {
  const base = { bounds: [-5.4, 5.4, -3.3, 3.5] as [number, number, number, number], start: [0, 2.9] as [number, number], startFacing: Math.PI, follow: [0, 3.6, 5.2] as [number, number, number] };
  if (kind === "lab")
    return {
      ...base,
      obstacles: [
        ...[-0.6, 1.3].flatMap((z) => [-2.3, 2.3].map((x) => ({ x, z: z + 0.15, hw: 1.5, hd: 0.62 }))),
        { x: 0, z: -2.6, hw: 0.95, hd: 0.45 },
        { x: 5.2, z: -3.2, hw: 0.7, hd: 0.5 },
      ],
      spots: [{ id: "0", x: 0, z: -2.6, reach: 1.8 }],
    };
  if (kind === "library")
    return {
      ...base,
      bounds: [-5.4, 5.0, -3.2, 3.5],
      obstacles: [-2.2, 1.2].map((x) => ({ x, z: 1.2, hw: 1.15, hd: 1.05 })),
      spots: [-4, -1.35, 1.35, 4].map((x, i) => ({ id: String(i), x, z: -3.4, reach: 1.25 })),
    };
  if (kind === "hall")
    return {
      ...base,
      bounds: [-5.4, 5.4, -3.4, -1.45],
      start: [-1.5, -1.9],
      obstacles: [{ x: 2.8, z: -2.6, hw: 0.45, hd: 0.35 }],
      spots: [{ id: "0", x: 0, z: -3.6, reach: 1.7 }],
      follow: [0, 3.4, 4.6],
    };
  return {
    ...base,
    bounds: [-4.8, 4.8, -3.3, 3.5],
    obstacles: [{ x: 0, z: 0, r: 1.6 }, ...[-3, 3].map((x) => ({ x, z: 2.2, hw: 0.85, hd: 0.7 }))],
    spots: [{ id: "0", x: 0, z: 0, reach: 2.5 }],
  };
}
