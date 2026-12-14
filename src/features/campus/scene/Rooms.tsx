"use client";
import { RoundedBox, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Bookshelf, Chair, Desk, Flask, Plant, WallWindow } from "./props";
import { boardTexture, gridTexture, periodicTexture, woodTexture } from "./textures";

export type RoomKind = "library" | "lab" | "hall" | "ai";
export type RoomSpot = { label: string; href: string | null };
type V3 = [number, number, number];

/** Where the label of each object (in the order of the room's hotspots) floats in the room. */
export const ROOM_ANCHORS: Record<RoomKind, V3[]> = {
  lab: [[0, 2.25, -2.6]],
  library: [[-4, 2.95, -3.6], [-1.35, 3.3, -3.6], [1.35, 2.95, -3.6], [4, 3.3, -3.6]],
  hall: [[0, 3.3, -3.7]],
  ai: [[0, 2.85, 0]],
};

/** Camera for each room (position), all looking at the room centre. */
export const ROOM_CAMERA: Record<RoomKind, V3> = {
  lab: [0, 4.4, 9.2],
  library: [0, 4.2, 9.2],
  hall: [0, 6.6, 8.6],
  ai: [0, 3.8, 9.2],
};

const W = 12;
const D = 8;
const WALL_H = 3.4;

/** Clickable object wrapper: pointer cursor and navigation when a target exists. */
function Hot({ spot, onGo, children }: { spot?: RoomSpot; onGo: (href: string) => void; children: React.ReactNode }) {
  const href = spot?.href;
  return (
    <group
      onClick={(e) => {
        if (!href) return;
        e.stopPropagation();
        onGo(href);
      }}
      onPointerOver={() => href && (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      {children}
    </group>
  );
}

function Shell({ floor, wall, dark = false, windows = true }: { floor: THREE.Texture; wall: string; dark?: boolean; windows?: boolean }) {
  return (
    <group>
      {/* the floor continues towards the viewer (corridor), so the walking camera never looks past its edge */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3]}>
        <planeGeometry args={[W, D + 6]} />
        <meshStandardMaterial map={floor} roughness={dark ? 0.4 : 0.7} />
      </mesh>
      <mesh receiveShadow position={[0, WALL_H / 2, -D / 2]}>
        <boxGeometry args={[W, WALL_H, 0.15]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh receiveShadow position={[-W / 2, WALL_H / 2, 0]}>
        <boxGeometry args={[0.15, WALL_H, D]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh receiveShadow position={[W / 2, WALL_H / 2, 0]}>
        <boxGeometry args={[0.15, WALL_H, D]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      {/* skirting */}
      <mesh position={[0, 0.06, -D / 2 + 0.09]}>
        <boxGeometry args={[W, 0.12, 0.03]} />
        <meshStandardMaterial color={dark ? "#22d3ee" : "#ffffff"} emissive={dark ? "#22d3ee" : "#000"} emissiveIntensity={dark ? 1 : 0} />
      </mesh>
      {windows && [-2.2, 0, 2.2].map((z) => <WallWindow key={z} position={[-W / 2 + 0.09, 1.75, z]} rotation={Math.PI / 2} size={[1.5, 1.5]} />)}
    </group>
  );
}

function Lights({ dark = false }: { dark?: boolean }) {
  return (
    <>
      <ambientLight intensity={dark ? 0.45 : 0.45} />
      <hemisphereLight args={[dark ? "#3b4cff" : "#fff8ee", dark ? "#0b1030" : "#b89a7a", dark ? 0.35 : 0.55]} />
      <directionalLight
        castShadow
        position={[-9, 7, 3]}
        intensity={dark ? 0.3 : 1.6}
        color="#fff1d6"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0005}
      />
      {!dark && <pointLight position={[2, 3, 1]} intensity={6} distance={10} color="#ffe9c4" />}
    </>
  );
}

/* ---------------- Chemistry laboratory ---------------- */
function AtomModel({ animate }: { animate: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (animate && g.current) g.current.rotation.y += dt * 0.6;
  });
  const nucleus = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const y = 1 - (i / 11) * 2;
        const r = Math.sqrt(1 - y * y);
        const phi = i * Math.PI * (3 - Math.sqrt(5));
        return { p: [Math.cos(phi) * r * 0.11, y * 0.11, Math.sin(phi) * r * 0.11] as V3, c: i % 2 ? "#9aa0c8" : "#ff6b6b" };
      }),
    [],
  );
  return (
    <group ref={g}>
      {nucleus.map((n, i) => (
        <mesh key={i} position={n.p} castShadow>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color={n.c} roughness={0.3} metalness={0.1} />
        </mesh>
      ))}
      {[0.32, 0.5].map((r, k) => (
        <group key={r} rotation={[Math.PI / 2 + k * 0.5, k * 0.6, 0]}>
          <mesh>
            <torusGeometry args={[r, 0.006, 8, 64]} />
            <meshStandardMaterial color="#9fb3ff" emissive="#6d7dff" emissiveIntensity={0.8} />
          </mesh>
          {Array.from({ length: k === 0 ? 2 : 4 }, (_, i) => {
            const a = (i / (k === 0 ? 2 : 4)) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * r, Math.sin(a) * r, 0]}>
                <sphereGeometry args={[0.035, 12, 12]} />
                <meshStandardMaterial color="#2dd4bf" emissive="#2dd4bf" emissiveIntensity={0.9} />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function LabRoom({ spots, onGo, animate }: { spots: RoomSpot[]; onGo: (h: string) => void; animate: boolean }) {
  const floor = useMemo(() => woodTexture("light"), []);
  const board = useMemo(() => boardTexture(), []);
  const periodic = useMemo(() => periodicTexture(), []);
  const liquids = ["#38bdf8", "#f472b6", "#a3e635", "#facc15", "#fb923c", "#c084fc"];
  return (
    <group>
      <Lights />
      <Shell floor={floor} wall="#eef2f6" />
      {/* whiteboard and periodic table */}
      <mesh position={[-1.4, 1.8, -D / 2 + 0.09]}>
        <planeGeometry args={[3.6, 1.4]} />
        <meshStandardMaterial map={board} roughness={0.3} />
      </mesh>
      <mesh position={[-1.4, 1.8, -D / 2 + 0.085]}>
        <planeGeometry args={[3.75, 1.55]} />
        <meshStandardMaterial color="#9aa3ad" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[2.7, 1.9, -D / 2 + 0.09]}>
        <planeGeometry args={[2.2, 1.4]} />
        <meshStandardMaterial map={periodic} roughness={0.6} />
      </mesh>
      {/* fume hood */}
      <group position={[W / 2 - 0.8, 0, -D / 2 + 0.8]}>
        <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
          <boxGeometry args={[1.3, 0.9, 0.9]} />
          <meshStandardMaterial color="#2f3e55" roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0, 1.6, -0.05]}>
          <boxGeometry args={[1.3, 1.4, 0.8]} />
          <meshStandardMaterial color="#dfe5ec" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.45, 0.36]}>
          <planeGeometry args={[1.15, 0.95]} />
          <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.35} roughness={0.05} />
        </mesh>
      </group>
      {/* lab benches with stools and flasks */}
      {[-0.6, 1.3].map((z, row) =>
        [-2.3, 2.3].map((x, col) => (
          <group key={`${row}-${col}`} position={[x, 0, z]}>
            <mesh castShadow receiveShadow position={[0, 0.42, 0]}>
              <boxGeometry args={[2.8, 0.84, 0.8]} />
              <meshStandardMaterial color="#2f3e55" roughness={0.6} />
            </mesh>
            <RoundedBox args={[2.95, 0.07, 0.9]} radius={0.02} position={[0, 0.88, 0]} castShadow receiveShadow>
              <meshStandardMaterial color="#f4f6f8" roughness={0.3} />
            </RoundedBox>
            {[-0.9, 0, 0.9].map((fx, k) => (
              <Flask key={fx} position={[fx, 0.92, -0.15]} color={liquids[(row * 2 + col + k) % liquids.length]} scale={1.2} />
            ))}
            {[-0.9, 0.9].map((sx) => (
              <group key={sx} position={[sx, 0, 0.75]}>
                <mesh castShadow position={[0, 0.6, 0]}>
                  <cylinderGeometry args={[0.18, 0.18, 0.06, 16]} />
                  <meshStandardMaterial color="#14b8a6" roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.3, 0]}>
                  <cylinderGeometry args={[0.03, 0.05, 0.6, 8]} />
                  <meshStandardMaterial color="#2b2f38" metalness={0.6} roughness={0.4} />
                </mesh>
              </group>
            ))}
          </group>
        )),
      )}
      {/* teacher's desk with the interactive atom model */}
      <Desk position={[0, 0, -2.6]} size={[1.8, 0.8]} top="#e9edf2" />
      <Hot spot={spots[0]} onGo={onGo}>
        <group position={[0, 1.35, -2.6]} scale={1.8}>
          <AtomModel animate={animate} />
        </group>
        <mesh position={[0, 0.82, -2.6]}>
          <cylinderGeometry args={[0.18, 0.22, 0.08, 24]} />
          <meshStandardMaterial color="#1f2937" metalness={0.5} roughness={0.3} />
        </mesh>
      </Hot>
      <Plant position={[W / 2 - 0.6, 0, 2.8]} />
      <Plant position={[-W / 2 + 0.6, 0, 3.2]} scale={0.9} />
    </group>
  );
}

/* ---------------- Library ---------------- */
function LibraryRoom({ spots, onGo }: { spots: RoomSpot[]; onGo: (h: string) => void }) {
  const floor = useMemo(() => woodTexture("dark"), []);
  return (
    <group>
      <Lights />
      <Shell floor={floor} wall="#efe4d2" />
      {/* four subject shelves on the back wall: each one opens the catalogue for its subject */}
      {[-4, -1.35, 1.35, 4].map((x, i) => (
        <group key={x}>
          <Hot spot={spots[i]} onGo={onGo}>
            <Bookshelf position={[x, 0, -D / 2 + 0.3]} seed={i + 3} width={2.2} height={2.6} highlight={!!spots[i]?.href} />
          </Hot>
        </group>
      ))}
      <Bookshelf position={[W / 2 - 0.35, 0, -1.2]} rotation={-Math.PI / 2} seed={21} width={2.2} height={2.2} />
      <Bookshelf position={[W / 2 - 0.35, 0, 1.4]} rotation={-Math.PI / 2} seed={22} width={2.2} height={2.2} />
      {/* rug, reading tables, chairs and green banker's lamps */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[-0.5, 0.005, 1.2]}>
        <planeGeometry args={[6.5, 3.6]} />
        <meshStandardMaterial color="#7c2d3a" roughness={1} />
      </mesh>
      {[-2.2, 1.2].map((x) => (
        <group key={x}>
          <Desk position={[x, 0, 1.2]} size={[2.2, 1.1]} top="#6b4428" />
          {[-0.6, 0.6].map((cx) => (
            <group key={cx}>
              <Chair position={[x + cx, 0, 2.05]} rotation={Math.PI} color="#7a3a2a" />
              <Chair position={[x + cx, 0, 0.35]} color="#7a3a2a" />
            </group>
          ))}
          <group position={[x, 0.78, 1.2]}>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.36, 8]} />
              <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.38, 0.05]} rotation={[0.25, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.09, 0.09, 0.4, 16, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color="#14532d" emissive="#86efac" emissiveIntensity={0.15} side={THREE.DoubleSide} />
            </mesh>
            <pointLight position={[0, 0.3, 0.05]} intensity={1.2} distance={2.2} color="#ffe0a3" />
          </group>
          {[-0.3, 0.35].map((bx, k) => (
            <mesh key={bx} castShadow position={[x + bx, 0.8, 1.1 + k * 0.15]} rotation={[0, k * 0.4, 0]}>
              <boxGeometry args={[0.32, 0.05, 0.24]} />
              <meshStandardMaterial color={k ? "#2e6fbe" : "#b23a48"} />
            </mesh>
          ))}
        </group>
      ))}
      <Plant position={[-W / 2 + 0.6, 0, 3.2]} scale={1.1} />
    </group>
  );
}

/* ---------------- Lecture hall ---------------- */
function HallRoom({ spots, onGo }: { spots: RoomSpot[]; onGo: (h: string) => void }) {
  const floor = useMemo(() => {
    const t = woodTexture("light");
    return t;
  }, []);
  const board = useMemo(() => boardTexture(), []);
  const rows = 4;
  return (
    <group>
      <Lights />
      <Shell floor={floor} wall="#e7e2f3" />
      {/* screen with the next lesson: the main object of this room */}
      <Hot spot={spots[0]} onGo={onGo}>
        <mesh position={[0, 2, -D / 2 + 0.1]}>
          <planeGeometry args={[5, 1.9]} />
          <meshStandardMaterial map={board} emissive="#ffffff" emissiveIntensity={0.15} roughness={0.4} />
        </mesh>
        <mesh position={[0, 2, -D / 2 + 0.09]}>
          <planeGeometry args={[5.2, 2.1]} />
          <meshStandardMaterial color="#2f2a4a" />
        </mesh>
      </Hot>
      {/* lectern */}
      <group position={[2.8, 0, -2.6]}>
        <mesh castShadow position={[0, 0.55, 0]}>
          <boxGeometry args={[0.7, 1.1, 0.5]} />
          <meshStandardMaterial color="#5b3fd6" roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, 1.13, 0.02]} rotation={[-0.3, 0, 0]}>
          <boxGeometry args={[0.8, 0.05, 0.55]} />
          <meshStandardMaterial color="#3b2a8f" roughness={0.5} />
        </mesh>
      </group>
      {/* tiered seating rising towards the viewer */}
      {Array.from({ length: rows }, (_, r) => {
        const z = -0.8 + r * 1.15;
        const y = r * 0.16;
        return (
          <group key={r} position={[0, y, z]}>
            <mesh receiveShadow castShadow position={[0, -y / 2 - 0.001, 0.2]}>
              <boxGeometry args={[W - 0.3, Math.max(y, 0.01), 1.15]} />
              <meshStandardMaterial color="#6b6f8a" roughness={0.95} />
            </mesh>
            <RoundedBox args={[8, 0.05, 0.42]} radius={0.02} position={[0, 0.78, -0.2]} castShadow>
              <meshStandardMaterial color="#d6c3a5" roughness={0.6} />
            </RoundedBox>
            <mesh position={[0, 0.4, -0.38]}>
              <boxGeometry args={[8, 0.76, 0.04]} />
              <meshStandardMaterial color="#c4b090" roughness={0.7} />
            </mesh>
            {Array.from({ length: 9 }, (_, c) => (
              <Chair key={c} position={[-3.6 + c * 0.9, 0, 0.25]} rotation={Math.PI} color={r % 2 ? "#6d5cff" : "#7c3aed"} />
            ))}
          </group>
        );
      })}
    </group>
  );
}

/* ---------------- AI centre ---------------- */
function Hologram({ animate }: { animate: boolean }) {
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    if (!animate) return;
    if (outer.current) { outer.current.rotation.y += dt * 0.5; outer.current.rotation.x += dt * 0.2; }
    if (inner.current) inner.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 2) * 0.06);
  });
  return (
    <group>
      <mesh ref={outer}>
        <icosahedronGeometry args={[0.7, 1]} />
        <meshBasicMaterial color="#67e8f9" wireframe transparent opacity={0.75} />
      </mesh>
      <mesh ref={inner}>
        <sphereGeometry args={[0.32, 32, 32]} />
        <meshStandardMaterial color="#a78bfa" emissive="#a78bfa" emissiveIntensity={2} />
      </mesh>
      <mesh position={[0, -0.75, 0]}>
        <coneGeometry args={[0.9, 1.5, 32, 1, true]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

function AiRoom({ spots, onGo, animate }: { spots: RoomSpot[]; onGo: (h: string) => void; animate: boolean }) {
  const floor = useMemo(() => gridTexture(), []);
  return (
    <group>
      <Lights dark />
      <Shell floor={floor} wall="#1a2150" dark windows={false} />
      {/* glowing strips on the walls */}
      {[0.9, 2.6].map((y) => (
        <mesh key={y} position={[0, y, -D / 2 + 0.09]}>
          <boxGeometry args={[W - 0.4, 0.03, 0.02]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.5} />
        </mesh>
      ))}
      {/* server racks with status lights */}
      {[-1, 1].map((side) =>
        [-2.4, -0.8, 0.8].map((z) => (
          <group key={`${side}${z}`} position={[side * (W / 2 - 0.5), 0, z]}>
            <mesh castShadow position={[0, 1.1, 0]}>
              <boxGeometry args={[0.7, 2.2, 1.2]} />
              <meshStandardMaterial color="#2a3166" metalness={0.5} roughness={0.35} />
            </mesh>
            {Array.from({ length: 8 }, (_, k) => (
              <mesh key={k} position={[-side * 0.36, 0.35 + k * 0.24, (k % 3) * 0.25 - 0.25]}>
                <boxGeometry args={[0.01, 0.04, 0.1]} />
                <meshStandardMaterial color={k % 3 ? "#22d3ee" : "#a3e635"} emissive={k % 3 ? "#22d3ee" : "#a3e635"} emissiveIntensity={2} />
              </mesh>
            ))}
          </group>
        )),
      )}
      {/* central platform and hologram: the way to the AI tutor */}
      <Hot spot={spots[0]} onGo={onGo}>
        <mesh receiveShadow position={[0, 0.08, 0]}>
          <cylinderGeometry args={[1.5, 1.6, 0.16, 48]} />
          <meshStandardMaterial color="#1e2452" metalness={0.7} roughness={0.25} />
        </mesh>
        {[1.2, 1.45].map((r) => (
          <mesh key={r} position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.02, 8, 64]} />
            <meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={2} />
          </mesh>
        ))}
        <group position={[0, 1.7, 0]}>
          <Hologram animate={animate} />
        </group>
      </Hot>
      <pointLight position={[0, 1.8, 0]} intensity={8} distance={7} color="#a78bfa" />
      <pointLight position={[0, 3, 2]} intensity={4} distance={9} color="#22d3ee" />
      {animate && <Sparkles count={60} scale={[5, 3, 5]} position={[0, 1.6, 0]} size={2.5} speed={0.3} color="#67e8f9" />}
      {/* workstations */}
      {[-3, 3].map((x) => (
        <group key={x} position={[x, 0, 2]}>
          <Desk position={[0, 0, 0]} size={[1.6, 0.7]} top="#1e2452" />
          <mesh position={[0, 1.05, -0.2]}>
            <boxGeometry args={[0.9, 0.5, 0.03]} />
            <meshStandardMaterial color="#0b1030" emissive="#3b82f6" emissiveIntensity={0.6} />
          </mesh>
          <Chair position={[0, 0, 0.6]} rotation={Math.PI} color="#312e81" />
        </group>
      ))}
    </group>
  );
}

export function Room({ kind, spots, onGo, animate }: { kind: RoomKind; spots: RoomSpot[]; onGo: (h: string) => void; animate: boolean }) {
  if (kind === "lab") return <LabRoom spots={spots} onGo={onGo} animate={animate} />;
  if (kind === "library") return <LibraryRoom spots={spots} onGo={onGo} />;
  if (kind === "hall") return <HallRoom spots={spots} onGo={onGo} />;
  return <AiRoom spots={spots} onGo={onGo} animate={animate} />;
}
