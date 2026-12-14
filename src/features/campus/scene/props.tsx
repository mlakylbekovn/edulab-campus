"use client";
import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import { rng } from "./textures";

type V3 = [number, number, number];

/** Low-poly tree: trunk and two layered crowns. */
export function Tree({ position, scale = 1, tint = 0 }: { position: V3; scale?: number; tint?: number }) {
  const greens = ["#3f8f3a", "#4c9a43", "#367d34", "#5aa24a"];
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.09, 0.13, 1.1, 7]} />
        <meshStandardMaterial color="#6b4a2f" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 1.35, 0]}>
        <icosahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color={greens[tint % 4]} roughness={0.8} flatShading />
      </mesh>
      <mesh castShadow position={[0.12, 1.85, -0.05]}>
        <icosahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color={greens[(tint + 1) % 4]} roughness={0.8} flatShading />
      </mesh>
    </group>
  );
}

export function LampPost({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.035, 0.05, 1.8, 8]} />
        <meshStandardMaterial color="#2f3440" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color="#fff6d8" emissive="#ffe7a3" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

export function Bench({ position, rotation = 0 }: { position: V3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[0, 0.12, 0.24].map((z) => (
        <mesh key={z} castShadow position={[0, 0.42, z - 0.12]}>
          <boxGeometry args={[1.2, 0.05, 0.1]} />
          <meshStandardMaterial color="#a0703f" roughness={0.8} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.68, -0.18]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[1.2, 0.3, 0.05]} />
        <meshStandardMaterial color="#a0703f" roughness={0.8} />
      </mesh>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.06, 0.4, 0.4]} />
          <meshStandardMaterial color="#2f3440" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function Plant({ position, scale = 1 }: { position: V3; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.2, 0.15, 0.44, 12]} />
        <meshStandardMaterial color="#e9e4da" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 0.72, 0]}>
        <icosahedronGeometry args={[0.38, 1]} />
        <meshStandardMaterial color="#3f8f3a" roughness={0.8} flatShading />
      </mesh>
    </group>
  );
}

/** Table with four legs. */
export function Desk({ position, size = [1.2, 0.6], height = 0.75, top = "#d9c3a0", rotation = 0 }: { position: V3; size?: [number, number]; height?: number; top?: string; rotation?: number }) {
  const [w, d] = size;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[w, 0.05, d]} radius={0.02} position={[0, height, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={top} roughness={0.55} />
      </RoundedBox>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} castShadow position={[(sx * (w - 0.08)) / 2, height / 2, (sz * (d - 0.08)) / 2]}>
          <boxGeometry args={[0.04, height, 0.04]} />
          <meshStandardMaterial color="#3a3f4b" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function Chair({ position, rotation = 0, color = "#3d5af1" }: { position: V3; rotation?: number; color?: string }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[0.42, 0.05, 0.42]} radius={0.02} position={[0, 0.45, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.42, 0.05]} radius={0.02} position={[0, 0.68, -0.19]} castShadow>
        <meshStandardMaterial color={color} roughness={0.6} />
      </RoundedBox>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} position={[sx * 0.18, 0.22, sz * 0.18]}>
          <boxGeometry args={[0.03, 0.45, 0.03]} />
          <meshStandardMaterial color="#2b2f38" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** Bookshelf filled with books of different heights and colours (deterministic). */
export function Bookshelf({ position, rotation = 0, seed = 1, width = 1.6, height = 2.2, highlight = false }: { position: V3; rotation?: number; seed?: number; width?: number; height?: number; highlight?: boolean }) {
  const books = useMemo(() => {
    const r = rng(seed);
    const colors = ["#b23a48", "#2e6fbe", "#2a9d8f", "#e9c46a", "#6d597a", "#f4a261", "#264653", "#8d99ae"];
    const out: { x: number; y: number; h: number; w: number; c: string }[] = [];
    const shelves = 4;
    for (let s = 0; s < shelves; s++) {
      let x = -width / 2 + 0.08;
      const y = 0.12 + (s * (height - 0.2)) / shelves;
      while (x < width / 2 - 0.12) {
        const w = 0.05 + r() * 0.05;
        const h = 0.26 + r() * 0.16;
        if (r() > 0.08) out.push({ x: x + w / 2, y: y + h / 2, h, w, c: colors[Math.floor(r() * colors.length)] });
        x += w + 0.008;
      }
    }
    return out;
  }, [seed, width, height]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow receiveShadow position={[0, height / 2, -0.17]}>
        <boxGeometry args={[width, height, 0.04]} />
        <meshStandardMaterial color="#7a5233" roughness={0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[(s * width) / 2, height / 2, 0]}>
          <boxGeometry args={[0.05, height, 0.38]} />
          <meshStandardMaterial color="#8b5e3c" roughness={0.75} emissive={highlight ? "#ffd24d" : "#000"} emissiveIntensity={highlight ? 0.35 : 0} />
        </mesh>
      ))}
      {Array.from({ length: 5 }, (_, s) => (
        <mesh key={s} castShadow receiveShadow position={[0, 0.1 + (s * (height - 0.2)) / 4, 0]}>
          <boxGeometry args={[width, 0.04, 0.38]} />
          <meshStandardMaterial color="#8b5e3c" roughness={0.75} />
        </mesh>
      ))}
      {books.map((b, i) => (
        <mesh key={i} castShadow position={[b.x, b.y, 0.02]}>
          <boxGeometry args={[b.w, b.h, 0.26]} />
          <meshStandardMaterial color={b.c} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Window in a wall: frame, mullions and a bright pane (daylight). */
export function WallWindow({ position, rotation = 0, size = [1.6, 1.3] }: { position: V3; rotation?: number; size?: [number, number] }) {
  const [w, h] = size;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#cfe8ff" emissive="#bfe0ff" emissiveIntensity={0.9} />
      </mesh>
      {[[0, h / 2, w + 0.08, 0.08], [0, -h / 2, w + 0.08, 0.08], [0, 0, w, 0.04]].map(([x, y, ww, hh], i) => (
        <mesh key={i} position={[x, y, 0.02]}>
          <boxGeometry args={[ww, hh, 0.06]} />
          <meshStandardMaterial color="#f2f2f2" />
        </mesh>
      ))}
      {[-w / 2, 0, w / 2].map((x, i) => (
        <mesh key={`v${i}`} position={[x, 0, 0.02]}>
          <boxGeometry args={[i === 1 ? 0.04 : 0.08, h, 0.06]} />
          <meshStandardMaterial color="#f2f2f2" />
        </mesh>
      ))}
    </group>
  );
}

/** Glass flask with coloured liquid. */
export function Flask({ position, color = "#38bdf8", scale = 1 }: { position: V3; color?: string; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.09, 0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshPhysicalMaterial color="#ffffff" transmission={0.9} roughness={0.05} thickness={0.1} transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <sphereGeometry args={[0.075, 16, 16, 0, Math.PI * 2, Math.PI / 2.2, Math.PI / 1.8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.12, 12]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.35} roughness={0.05} />
      </mesh>
    </group>
  );
}
