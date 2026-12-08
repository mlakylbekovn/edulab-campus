export type BuildingId = "library" | "lab" | "hall" | "ai" | "sport" | "cafe";
export const BUILDINGS: { id: BuildingId; interior: boolean; position: [number, number]; color: string; height: number }[] = [
  { id: "library", interior: true, position: [-4, -2], color: "#4f6bff", height: 2.2 },
  { id: "lab", interior: true, position: [0, -3], color: "#2dd4bf", height: 2.6 },
  { id: "hall", interior: true, position: [4, -2], color: "#7c5cff", height: 2.0 },
  { id: "ai", interior: true, position: [0, 1], color: "#a78bfa", height: 3.2 },
  { id: "sport", interior: false, position: [-4, 3], color: "#f59e0b", height: 1.2 },
  { id: "cafe", interior: false, position: [4, 3], color: "#f472b6", height: 1.0 },
];
