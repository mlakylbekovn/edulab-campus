"use client";
import { Instance, Instances, Sky } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { BUILDINGS, type BuildingId } from "../buildings";
import { Bench, LampPost, Tree } from "./props";
import { grassTexture, pavingTexture, rng } from "./textures";

type Building = (typeof BUILDINGS)[number];
const FLOOR_H = 1.1;
type V3 = [number, number, number];

/** Window positions on the four facades of a box building (local coordinates, facing outwards). */
function facadeWindows(w: number, d: number, floors: number, skipDoor: boolean) {
  const out: { p: V3; r: number }[] = [];
  const faces: { len: number; off: number; rot: number; axis: "x" | "z"; sign: number }[] = [
    { len: w, off: d / 2, rot: 0, axis: "z", sign: 1 },
    { len: w, off: d / 2, rot: Math.PI, axis: "z", sign: -1 },
    { len: d, off: w / 2, rot: Math.PI / 2, axis: "x", sign: 1 },
    { len: d, off: w / 2, rot: -Math.PI / 2, axis: "x", sign: -1 },
  ];
  for (const f of faces) {
    const cols = Math.max(1, Math.floor(f.len / 0.85));
    for (let fl = 0; fl < floors; fl++) {
      for (let c = 0; c < cols; c++) {
        const t = -f.len / 2 + (c + 0.5) * (f.len / cols);
        if (skipDoor && fl === 0 && f.axis === "z" && f.sign === 1 && Math.abs(t) < 0.7) continue;
        const y = fl * FLOOR_H + 0.62;
        const p: V3 = f.axis === "z" ? [t, y, f.sign * (f.off + 0.012)] : [f.sign * (f.off + 0.012), y, t];
        out.push({ p, r: f.rot });
      }
    }
  }
  return out;
}

function Windows({ items, tall = false }: { items: { p: V3; r: number }[]; tall?: boolean }) {
  return (
    <Instances limit={items.length + 1}>
      <planeGeometry args={[0.5, tall ? 0.8 : 0.62]} />
      <meshStandardMaterial color="#8fb8de" emissive="#cfe6ff" emissiveIntensity={0.22} metalness={0.6} roughness={0.15} />
      {items.map((it, i) => (
        <Instance key={i} position={it.p} rotation={[0, it.r, 0]} />
      ))}
    </Instances>
  );
}

function Entrance({ d, accent, columns }: { d: number; accent: string; columns: boolean }) {
  return (
    <group position={[0, 0, d / 2]}>
      <mesh position={[0, 0.55, 0.01]}>
        <planeGeometry args={[0.9, 1.1]} />
        <meshStandardMaterial color="#1f2a3a" metalness={0.7} roughness={0.2} />
      </mesh>
      <mesh castShadow position={[0, 1.22, 0.35]}>
        <boxGeometry args={[1.6, 0.08, 0.75]} />
        <meshStandardMaterial color={accent} roughness={0.5} />
      </mesh>
      {columns &&
        [-0.7, 0.7].map((x) => (
          <mesh key={x} castShadow position={[x, 0.6, 0.65]}>
            <cylinderGeometry args={[0.07, 0.07, 1.2, 12]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.6} />
          </mesh>
        ))}
      {[0, 1].map((s) => (
        <mesh key={s} receiveShadow position={[0, 0.04 + s * 0.06, 0.55 + 0.3 - s * 0.15]}>
          <boxGeometry args={[1.8 - s * 0.3, 0.08, 0.6 - s * 0.3]} />
          <meshStandardMaterial color="#cfc8bb" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function BuildingModel({ b, glow }: { b: Building; glow: number }) {
  const [w, d] = b.size;
  const H = b.floors * FLOOR_H;
  const windows = useMemo(() => facadeWindows(w, d, b.floors, true), [w, d, b.floors]);
  const emissive = glow > 0 ? "#ffd24d" : "#000000";

  if (b.style === "glass") {
    const r = w / 2;
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, H / 2, 0]}>
          <cylinderGeometry args={[r, r, H, 40]} />
          <meshStandardMaterial color="#9cc3ec" metalness={0.35} roughness={0.15} emissive={glow > 0 ? "#ffd24d" : "#4a78b8"} emissiveIntensity={glow > 0 ? glow * 0.3 : 0.18} />
        </mesh>
        {/* vertical mullions */}
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return (
            <mesh key={`m${i}`} position={[Math.cos(a) * (r + 0.015), H / 2, Math.sin(a) * (r + 0.015)]} rotation={[0, -a, 0]}>
              <boxGeometry args={[0.04, H, 0.04]} />
              <meshStandardMaterial color="#e8eef6" metalness={0.6} roughness={0.3} />
            </mesh>
          );
        })}
        {Array.from({ length: b.floors + 1 }, (_, i) => (
          <mesh key={i} position={[0, i * FLOOR_H, 0]}>
            <torusGeometry args={[r + 0.03, 0.05, 8, 48]} />
            <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={0.6 + glow} />
          </mesh>
        ))}
        <mesh castShadow position={[0, H + 0.35, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.7, 8]} />
          <meshStandardMaterial color="#cfd6e4" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, H + 0.75, 0]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={1.5} />
        </mesh>
        <group position={[0, 0, r - 0.2]}>
          <Entrance d={0.4} accent={b.accent} columns={false} />
        </group>
      </group>
    );
  }

  if (b.style === "arena") {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, 0.7, 0]}>
          <boxGeometry args={[w, 1.4, d]} />
          <meshStandardMaterial color={b.wall} roughness={0.7} emissive={emissive} emissiveIntensity={glow * 0.25} />
        </mesh>
        <mesh castShadow position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[d / 2, d / 2, w, 32, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color={b.accent} roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.6, d / 2 + 0.01]}>
          <planeGeometry args={[w * 0.8, 0.9]} />
          <meshStandardMaterial color="#8fb8de" metalness={0.6} roughness={0.15} emissive="#cfe6ff" emissiveIntensity={0.2} />
        </mesh>
        {/* small sports field next to the hall */}
        <group position={[0, 0.02, d / 2 + 1.6]}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w, 2]} />
            <meshStandardMaterial color="#c4553a" roughness={0.9} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <ringGeometry args={[0.35, 0.4, 32]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>
    );
  }

  if (b.style === "pavilion") {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, 0.6, 0]}>
          <boxGeometry args={[w, 1.2, d]} />
          <meshStandardMaterial color={b.wall} roughness={0.7} emissive={emissive} emissiveIntensity={glow * 0.25} />
        </mesh>
        <mesh position={[0, 0.6, d / 2 + 0.01]}>
          <planeGeometry args={[w * 0.85, 0.8]} />
          <meshStandardMaterial color="#8fb8de" metalness={0.6} roughness={0.15} emissive="#ffe2b8" emissiveIntensity={0.35} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} castShadow position={[-w / 2 + (i + 0.5) * (w / 8), 1.32, d / 2 + 0.3]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[w / 8, 0.04, 0.7]} />
            <meshStandardMaterial color={i % 2 ? "#ffffff" : b.accent} roughness={0.6} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 1.25, 0]}>
          <boxGeometry args={[w + 0.1, 0.1, d + 0.1]} />
          <meshStandardMaterial color="#6b6f7a" roughness={0.8} />
        </mesh>
        {[-0.8, 0.8].map((x) => (
          <group key={x} position={[x, 0, d / 2 + 1.5]}>
            <mesh castShadow position={[0, 0.38, 0]}>
              <cylinderGeometry args={[0.28, 0.28, 0.04, 20]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.4, 8]} />
              <meshStandardMaterial color="#2f3440" />
            </mesh>
            <mesh castShadow position={[0, 1.25, 0]}>
              <coneGeometry args={[0.75, 0.35, 8]} />
              <meshStandardMaterial color={b.accent} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.8, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
              <meshStandardMaterial color="#d0d0d0" />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // classic (brick, columns) and modern (white, glass ribbons, accent fins)
  const modern = b.style === "modern";
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, H / 2, 0]}>
        <boxGeometry args={[w, H, d]} />
        <meshStandardMaterial color={b.wall} roughness={modern ? 0.5 : 0.85} emissive={emissive} emissiveIntensity={glow * 0.25} />
      </mesh>
      {Array.from({ length: b.floors - 1 }, (_, i) => (
        <mesh key={i} castShadow position={[0, (i + 1) * FLOOR_H, 0]}>
          <boxGeometry args={[w + 0.06, 0.07, d + 0.06]} />
          <meshStandardMaterial color={modern ? "#c9d2dc" : "#efe6d6"} roughness={0.7} />
        </mesh>
      ))}
      <Windows items={windows} tall={modern} />
      {/* roof slab and coloured parapet */}
      <mesh castShadow position={[0, H + 0.05, 0]}>
        <boxGeometry args={[w + 0.12, 0.1, d + 0.12]} />
        <meshStandardMaterial color="#5c616d" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, H + 0.17, 0]}>
        <boxGeometry args={[w + 0.16, 0.16, d + 0.16]} />
        <meshStandardMaterial color={b.accent} roughness={0.5} emissive={b.accent} emissiveIntensity={0.08 + glow * 0.5} />
      </mesh>
      {modern &&
        [-w / 2 + 0.3, w / 2 - 0.3].map((x) => (
          <mesh key={x} castShadow position={[x, H / 2, d / 2 + 0.08]}>
            <boxGeometry args={[0.12, H, 0.16]} />
            <meshStandardMaterial color={b.accent} roughness={0.5} />
          </mesh>
        ))}
      {/* rooftop details */}
      <mesh castShadow position={[w / 4, H + 0.35, -d / 5]}>
        <boxGeometry args={[0.6, 0.35, 0.5]} />
        <meshStandardMaterial color="#9aa0ab" metalness={0.4} roughness={0.6} />
      </mesh>
      <Entrance d={d} accent={b.accent} columns={!modern} />
    </group>
  );
}

/** Building groups by id, so the walking camera can fade the ones that hide the character. */
const buildingGroups = new Map<string, THREE.Group>();
const faded = new Set<string>();

function setFaded(group: THREE.Group, on: boolean) {
  group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (on) {
        mat.userData.origOpacity ??= mat.opacity;
        mat.userData.origTransparent ??= mat.transparent;
        mat.transparent = true;
        mat.opacity = 0.18;
        mat.depthWrite = false;
      } else if (mat.userData.origOpacity !== undefined) {
        mat.opacity = mat.userData.origOpacity;
        mat.transparent = mat.userData.origTransparent;
        mat.depthWrite = true;
      }
      mat.needsUpdate = true;
    }
  });
}

/** Fades every building that stands between the camera and the character (2D footprint test). */
export function fadeOccluders(camX: number, camZ: number, px: number, pz: number) {
  const dx = px - camX;
  const dz = pz - camZ;
  const len2 = dx * dx + dz * dz || 1;
  for (const b of BUILDINGS) {
    const [bx, bz] = b.position;
    const t = Math.max(0, Math.min(1, ((bx - camX) * dx + (bz - camZ) * dz) / len2));
    const cx = camX + dx * t;
    const cz = camZ + dz * t;
    const r = Math.max(b.size[0], b.size[1]) / 2 + 0.3;
    const hit = Math.hypot(bx - cx, bz - cz) < r && t < 0.97;
    const g = buildingGroups.get(b.id);
    if (!g || hit === faded.has(b.id)) continue;
    if (hit) faded.add(b.id);
    else faded.delete(b.id);
    setFaded(g, hit);
  }
}

function BuildingNode({ b, active, onPick }: { b: Building; active: boolean; onPick: (b: Building) => void }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    buildingGroups.set(b.id, g);
    return () => {
      buildingGroups.delete(b.id);
      faded.delete(b.id);
    };
  }, [b.id]);
  const [x, z] = b.position;
  const rot = Math.atan2(-x, -z);
  return (
    <group
      ref={ref}
      position={[x, 0, z]}
      rotation={[0, rot, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(b);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "";
      }}
    >
      <BuildingModel b={b} glow={active ? 1 : hovered ? 0.5 : 0} />
    </group>
  );
}

/** Tree positions (deterministic), shared with the walking collision map. */
export function treeSpots() {
  const r = rng(42);
  const out: { p: V3; s: number; t: number }[] = [];
  while (out.length < 34) {
    const x = (r() - 0.5) * 34;
    const z = (r() - 0.5) * 28;
    const nearBuilding = BUILDINGS.some((b) => Math.hypot(b.position[0] - x, b.position[1] - z) < 3.6);
    const nearPath = Math.abs(x) < 1.4 || Math.abs(z) < 1.4 || Math.hypot(x, z) < 4.2;
    if (!nearBuilding && !nearPath) out.push({ p: [x, 0, z] as V3, s: 0.8 + r() * 0.6, t: Math.floor(r() * 4) });
  }
  return out;
}

/** Grass, paths, plaza with a fountain, trees, lamps and benches. */
function Grounds() {
  const grass = useMemo(() => grassTexture(), []);
  const paving = useMemo(() => pavingTexture(), []);
  const trees = useMemo(() => treeSpots(), []);
  const pathTiles = useMemo(() => {
    const t = paving.clone();
    t.needsUpdate = true;
    return t;
  }, [paving]);

  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[60, 50]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {/* paths from the plaza to every building */}
      {BUILDINGS.map((b) => {
        const [x, z] = b.position;
        const len = Math.hypot(x, z);
        return (
          <mesh key={b.id} receiveShadow position={[x / 2, 0.012, z / 2]} rotation={[-Math.PI / 2, 0, -Math.atan2(z, x)]}>
            <planeGeometry args={[len, 1.1]} />
            <meshStandardMaterial map={pathTiles} color="#e6e0d2" roughness={0.95} />
          </mesh>
        );
      })}
      {/* plaza and fountain */}
      <mesh receiveShadow position={[0, 0.02, 0]}>
        <cylinderGeometry args={[3.2, 3.2, 0.04, 48]} />
        <meshStandardMaterial map={paving} roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.2, 0]}>
        <cylinderGeometry args={[1.25, 1.35, 0.36, 40]} />
        <meshStandardMaterial color="#cfc8ba" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.12, 40]} />
        <meshStandardMaterial color="#4aa3df" metalness={0.3} roughness={0.08} emissive="#1d6fa5" emissiveIntensity={0.2} />
      </mesh>
      <mesh castShadow position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.12, 0.2, 0.8, 16]} />
        <meshStandardMaterial color="#e5dfd2" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.26, 24, 24]} />
        <meshStandardMaterial color="#6d7dff" metalness={0.5} roughness={0.25} />
      </mesh>
      {trees.map((t, i) => (
        <Tree key={i} position={t.p} scale={t.s} tint={t.t} />
      ))}
      {BUILDINGS.map((b) => {
        const [x, z] = b.position;
        const k = 0.55;
        const nx = -z / Math.hypot(x, z);
        const nz = x / Math.hypot(x, z);
        return <LampPost key={b.id} position={[x * k + nx * 0.9, 0, z * k + nz * 0.9]} />;
      })}
      {[0, 1, 2, 3].map((i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        return <Bench key={i} position={[Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6]} rotation={-a - Math.PI / 2} />;
      })}
    </group>
  );
}

/** Where each building's label floats (world coordinates). */
export function buildingAnchor(b: Building): V3 {
  const H = b.style === "arena" ? 1.4 + b.size[1] / 2 : b.floors * FLOOR_H;
  return [b.position[0], H + 0.9, b.position[1]];
}

export function Exterior({ active, onPick }: { active: BuildingId | null; onPick: (b: Building) => void }) {
  return (
    <>
      <Sky sunPosition={[60, 35, 40]} turbidity={6} rayleigh={1.4} mieCoefficient={0.004} mieDirectionalG={0.8} />
      <fog attach="fog" args={["#cfe1f2", 30, 70]} />
      <hemisphereLight args={["#e8f2ff", "#6b8e4e", 0.75]} />
      <directionalLight
        castShadow
        position={[14, 20, 10]}
        intensity={2.4}
        color="#fff4e0"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-bias={-0.0004}
      />
      <Grounds />
      {BUILDINGS.map((b) => (
        <BuildingNode key={b.id} b={b} active={active === b.id} onPick={onPick} />
      ))}
    </>
  );
}
