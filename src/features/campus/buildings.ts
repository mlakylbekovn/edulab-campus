export type BuildingId = "library" | "lab" | "hall" | "ai" | "sport" | "cafe";

export type BuildingStyle = "classic" | "modern" | "glass" | "arena" | "pavilion";

/**
 * Campus layout (x, z in metres around the central plaza) and look of each building.
 * `floors` × 1.1 m is the building height; `accent` colours the roof edge, sign and canopy.
 */
export const BUILDINGS: {
  id: BuildingId;
  interior: boolean;
  position: [number, number];
  size: [number, number];
  floors: number;
  wall: string;
  accent: string;
  style: BuildingStyle;
  /** Kept for older callers: the accent colour and the height in metres. */
  color: string;
  height: number;
}[] = [
  { id: "library", interior: true, position: [-7, -4.5], size: [4.2, 3], floors: 3, wall: "#c9805f", accent: "#4f6bff", style: "classic", color: "#4f6bff", height: 3.3 },
  { id: "lab", interior: true, position: [0, -7], size: [5, 3.2], floors: 3, wall: "#e9edf2", accent: "#14b8a6", style: "modern", color: "#14b8a6", height: 3.3 },
  { id: "hall", interior: true, position: [7, -4.5], size: [4.4, 3.2], floors: 2, wall: "#ddd3c4", accent: "#7c5cff", style: "classic", color: "#7c5cff", height: 2.2 },
  { id: "ai", interior: true, position: [0, 4.5], size: [3, 3], floors: 4, wall: "#9fb6d6", accent: "#a78bfa", style: "glass", color: "#a78bfa", height: 4.4 },
  { id: "sport", interior: false, position: [-7.5, 4.5], size: [4.6, 3.4], floors: 2, wall: "#e2e6ea", accent: "#f59e0b", style: "arena", color: "#f59e0b", height: 2.2 },
  { id: "cafe", interior: false, position: [7.5, 4.5], size: [3.2, 2.4], floors: 1, wall: "#f3e6d3", accent: "#f472b6", style: "pavilion", color: "#f472b6", height: 1.1 },
];
