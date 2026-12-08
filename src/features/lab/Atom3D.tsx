"use client";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useT } from "@/lib/i18n/client";
import { SHELLS, type ParticleKind } from "./atom-model";
import { prefersReducedMotion } from "./webgl";

type Props = { selected: ParticleKind | null; onSelect: (k: ParticleKind) => void; labels: Record<ParticleKind, string> };

const COLORS: Record<ParticleKind, string> = { proton: "#ff7a7a", neutron: "#9aa0c8", electron: "#2dd4bf" };
const HOME = new THREE.Vector3(0, 1.5, 9);

function nucleusPositions() {
  // 12 nucleons on a small sphere, deterministic (no randomness → stable for everyone).
  const pts: [number, number, number][] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const phi = i * Math.PI * (3 - Math.sqrt(5));
    pts.push([Math.cos(phi) * r * 0.55, y * 0.55, Math.sin(phi) * r * 0.55]);
  }
  return pts;
}

function Particle({ kind, position, selected, onSelect, size }: { kind: ParticleKind; position: [number, number, number]; selected: boolean; onSelect: (k: ParticleKind) => void; size: number }) {
  return (
    <mesh
      position={position}
      userData={{ kind }}
      scale={selected ? 1.25 : 1}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(kind);
      }}
    >
      <sphereGeometry args={[size, 24, 24]} />
      <meshStandardMaterial color={COLORS[kind]} emissive={selected ? "#ffd24d" : "#000000"} emissiveIntensity={selected ? 0.6 : 0} />
    </mesh>
  );
}

function Shell({ radius, count, speed, animate, selected, onSelect }: { radius: number; count: number; speed: number; animate: boolean; selected: boolean; onSelect: (k: ParticleKind) => void }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (animate && group.current) group.current.rotation.y += dt * speed;
  });
  return (
    <group ref={group}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.012, 8, 96]} />
        <meshBasicMaterial color="#8a90b8" />
      </mesh>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        return <Particle key={i} kind="electron" size={0.17} position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]} selected={selected} onSelect={onSelect} />;
      })}
    </group>
  );
}

type Api = { zoom: (f: number) => void; rotate: (deg: number) => void; reset: () => void; gl: THREE.WebGLRenderer };

function SceneApi({ controls, onReady }: { controls: React.RefObject<OrbitControlsImpl | null>; onReady: (api: Api) => void }) {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    onReady({
      gl,
      zoom: (f) => {
        const target = controls.current?.target ?? new THREE.Vector3();
        const dir = camera.position.clone().sub(target).multiplyScalar(f);
        const len = THREE.MathUtils.clamp(dir.length(), 4, 18);
        camera.position.copy(target.clone().add(dir.setLength(len)));
        controls.current?.update();
        invalidate();
      },
      rotate: (deg) => {
        const target = controls.current?.target ?? new THREE.Vector3();
        const off = camera.position.clone().sub(target).applyAxisAngle(new THREE.Vector3(0, 1, 0), (deg * Math.PI) / 180);
        camera.position.copy(target.clone().add(off));
        controls.current?.update();
        invalidate();
      },
      reset: () => {
        camera.position.copy(HOME);
        controls.current?.target.set(0, 0, 0);
        controls.current?.update();
        invalidate();
      },
    });
  }, [camera, gl, controls, invalidate, onReady]);
  return null;
}

/** Gaze selector: ray from the camera centre; hold on a particle for `dwell` seconds. Cancels when the gaze leaves. */
function Gaze({ enabled, dwell, onSelect, onProgress }: { enabled: boolean; dwell: number; onSelect: (k: ParticleKind) => void; onProgress: (p: number, k: ParticleKind | null) => void }) {
  const { camera, scene } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const state = useRef<{ kind: ParticleKind | null; t: number; fired: boolean }>({ kind: null, t: 0, fired: false });
  useFrame((_, dt) => {
    if (!enabled) return;
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData?.kind);
    const kind = (hit?.object.userData.kind as ParticleKind | undefined) ?? null;
    const s = state.current;
    if (kind !== s.kind) {
      s.kind = kind;
      s.t = 0;
      s.fired = false;
    } else if (kind && !s.fired) {
      s.t += dt;
      if (s.t >= dwell) {
        s.fired = true;
        onSelect(kind);
      }
    }
    onProgress(kind && !s.fired ? Math.min(1, s.t / dwell) : 0, kind);
  });
  return null;
}

const NUCLEUS = nucleusPositions();

export function Atom3D({ selected, onSelect, labels }: Props) {
  const { t } = useT();
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [api, setApi] = useState<Api | null>(null);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const [animate, setAnimate] = useState(() => !prefersReducedMotion());
  const [gaze, setGaze] = useState(false);
  const [dwell, setDwell] = useState(1.5);
  const [progress, setProgress] = useState<{ p: number; k: ParticleKind | null }>({ p: 0, k: null });
  const [vrSupported, setVrSupported] = useState<boolean | null>(null);
  const [vrSession, setVrSession] = useState<XRSession | null>(null);

  useEffect(() => {
    let live = true;
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || !window.isSecureContext) {
      queueMicrotask(() => live && setVrSupported(false));
    } else {
      xr.isSessionSupported("immersive-vr").then((ok) => live && setVrSupported(ok)).catch(() => live && setVrSupported(false));
    }
    const onMotion = () => prefersReducedMotion() && setAnimate(false);
    window.addEventListener("edulab:display", onMotion);
    return () => {
      live = false;
      window.removeEventListener("edulab:display", onMotion);
    };
  }, []);

  async function enterVR() {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    const gl = glRef.current;
    if (!xr || !gl) return;
    try {
      // "local" reference space: works seated, no walking or reaching required.
      const session = await xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
      gl.xr.enabled = true;
      gl.xr.setReferenceSpaceType("local");
      await gl.xr.setSession(session);
      setGaze(true);
      setVrSession(session);
      session.addEventListener("end", () => setVrSession(null));
    } catch {
      setVrSupported(false);
    }
  }

  return (
    <div className="space-y-3">
      <div role="img" aria-label={t("lab.canvasLabel")} className="relative h-[min(60vh,420px)] w-full overflow-hidden rounded-xl bg-[#0d0f26]">
        <Canvas camera={{ position: HOME.toArray(), fov: 45 }} frameloop={animate || gaze ? "always" : "demand"} dpr={[1, 1.75]}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 5, 5]} intensity={1.1} />
          {NUCLEUS.map((p, i) => (
            <Particle key={i} kind={i % 2 === 0 ? "proton" : "neutron"} size={0.32} position={p} selected={selected === (i % 2 === 0 ? "proton" : "neutron")} onSelect={onSelect} />
          ))}
          <Shell radius={2.2} count={SHELLS[0]} speed={0.5} animate={animate} selected={selected === "electron"} onSelect={onSelect} />
          <Shell radius={3.6} count={SHELLS[1]} speed={0.3} animate={animate} selected={selected === "electron"} onSelect={onSelect} />
          <OrbitControls ref={controls} enablePan={false} minDistance={4} maxDistance={18} enableDamping={animate} />
          <SceneApi
            controls={controls}
            onReady={(a) => {
              glRef.current = a.gl;
              setApi(a);
            }}
          />
          <Gaze enabled={gaze} dwell={dwell} onSelect={onSelect} onProgress={(p, k) => setProgress((prev) => (prev.p === p && prev.k === k ? prev : { p, k }))} />
        </Canvas>
        {gaze && (
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <svg width="44" height="44" viewBox="0 0 44 44">
              <circle cx="22" cy="22" r="4" fill="#ffd24d" />
              <circle cx="22" cy="22" r="18" fill="none" stroke="#ffffff55" strokeWidth="4" />
              <circle cx="22" cy="22" r="18" fill="none" stroke="#ffd24d" strokeWidth="4" strokeDasharray={`${progress.p * 113} 113`} transform="rotate(-90 22 22)" />
            </svg>
          </div>
        )}
      </div>
      {gaze && <p className="text-sm">{progress.k ? `${labels[progress.k]} — ${Math.round(progress.p * 100)}%` : ""}</p>}

      <div role="group" aria-label={t("lab.camera")} className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => api?.zoom(0.8)}>
          {t("lab.zoomIn")}
        </button>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => api?.zoom(1.25)}>
          {t("lab.zoomOut")}
        </button>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => api?.rotate(-20)}>
          {t("lab.rotateLeft")}
        </button>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => api?.rotate(20)}>
          {t("lab.rotateRight")}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => api?.reset()}>
          {t("lab.resetView")}
        </button>
      </div>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        {t("lab.animation")}
      </label>
      <div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={gaze} onChange={(e) => setGaze(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" aria-describedby="gaze-hint" />
          {t("lab.gaze")}
        </label>
        <p id="gaze-hint" className="text-sm text-muted">
          {t("lab.gazeHint", { s: dwell })}
        </p>
        {gaze && (
          <label className="mt-1 flex items-center gap-2 text-sm">
            {t("lab.dwell")}
            <select className="field w-auto py-1" value={dwell} onChange={(e) => setDwell(Number(e.target.value))}>
              {[0.8, 1.5, 2.5, 4].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="space-y-1">
        {vrSupported && !vrSession && (
          <button type="button" className="btn btn-secondary" onClick={enterVR}>
            {t("lab.vr")}
          </button>
        )}
        {vrSession && (
          <button type="button" className="btn btn-secondary" onClick={() => vrSession.end()}>
            {t("lab.vrExit")}
          </button>
        )}
        <p className="text-sm text-muted">
          {vrSupported === false ? t("lab.vrUnsupported") : vrSupported ? `${t("lab.vrNote")} ${t("lab.vrUntested")}` : ""}
        </p>
      </div>
    </div>
  );
}
