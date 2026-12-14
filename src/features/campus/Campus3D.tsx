"use client";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useT } from "@/lib/i18n/client";
import { prefersReducedMotion } from "@/features/lab/webgl";
import { BUILDINGS, type BuildingId } from "./buildings";
import { buildingAnchor, Exterior } from "./scene/Exterior";
import { Room, ROOM_ANCHORS, ROOM_CAMERA, type RoomKind, type RoomSpot } from "./scene/Rooms";

const ROOMS: RoomKind[] = ["library", "lab", "hall", "ai"];

function resetCursor() {
  document.body.style.cursor = "";
}

type Label = { id: string; pos: [number, number, number]; text: string; ariaLabel?: string; action: (() => void) | null; accent?: string; active?: boolean };

/**
 * Keeps the DOM labels on top of their 3D objects. Labels are ordinary buttons in the page
 * (keyboard, screen readers, browser zoom), positioned each rendered frame.
 */
function LabelProjector({ labels, els }: { labels: Label[]; els: React.RefObject<(HTMLElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    labels.forEach((l, i) => {
      const el = els.current[i];
      if (!el) return;
      v.set(...l.pos).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      el.style.visibility = visible ? "visible" : "hidden";
      el.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * size.width}px, ${(-v.y * 0.5 + 0.5) * size.height}px)`;
    });
  });
  return null;
}

/**
 * 3D campus: the grounds with all buildings, or the inside of an entered room.
 * Every clickable object also has a real button label on the model, and the list below the model
 * offers the same actions, so the 3D view is never the only way.
 */
export function Campus3D({ active, names, rooms }: { active: BuildingId | null; names: Record<BuildingId, string>; rooms: Record<BuildingId, RoomSpot[]> }) {
  const { t } = useT();
  const router = useRouter();
  const animate = useMemo(() => !prefersReducedMotion(), []);
  const room = active && (ROOMS as string[]).includes(active) ? (active as RoomKind) : null;

  const go = (href: string) => {
    resetCursor();
    router.push(href);
  };
  const pick = (b: (typeof BUILDINGS)[number]) => {
    resetCursor();
    if (b.interior) router.push(`/campus?enter=${b.id}&view=3d`, { scroll: false });
    else document.getElementById(`bld-${b.id}`)?.scrollIntoView({ block: "center" });
  };

  const labels: Label[] = room
    ? (rooms[room] ?? []).map((spot, i) => ({
        id: `${room}-${i}`,
        pos: ROOM_ANCHORS[room][i] ?? [0, 2.5, 0],
        text: spot.label,
        action: spot.href ? () => go(spot.href!) : null,
        active: !!spot.href,
      }))
    : BUILDINGS.map((b) => ({
        id: b.id,
        pos: buildingAnchor(b),
        text: names[b.id],
        ariaLabel: b.interior ? `${t("campus.enter")}: ${names[b.id]}` : undefined,
        action: b.interior ? () => pick(b) : null,
        accent: b.accent,
        active: active === b.id,
      }));
  const els = useRef<(HTMLElement | null)[]>([]);

  return (
    <div className="space-y-2">
      {room && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => router.push("/campus?view=3d", { scroll: false })}>
            ← {t("campus.backToCampus")}
          </button>
          <p className="text-sm text-muted">{t("campus.roomHint")}</p>
        </div>
      )}
      <div
        role="group"
        aria-label={room ? t("campus.roomLabel", { name: names[room] }) : t("campus.canvasLabel")}
        className="campus-stage relative h-[min(70vh,540px)] w-full overflow-hidden rounded-2xl"
      >
        <Canvas
          key={room ?? "campus"}
          shadows
          dpr={[1, 1.75]}
          frameloop={animate && (room === "lab" || room === "ai") ? "always" : "demand"}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: room === "ai" ? 1.1 : 1 }}
          camera={room ? { position: ROOM_CAMERA[room], fov: 45 } : { position: [0, 15, 21], fov: 40 }}
          onPointerMissed={resetCursor}
        >
          {room ? (
            <>
              <color attach="background" args={[room === "ai" ? "#05071a" : "#dfe7f1"]} />
              <Room kind={room} spots={rooms[room] ?? []} onGo={go} animate={animate} />
              <OrbitControls
                makeDefault
                target={[0, 1.2, -0.5]}
                enablePan={false}
                enableDamping
                minDistance={4.5}
                maxDistance={12}
                minPolarAngle={0.55}
                maxPolarAngle={1.45}
                minAzimuthAngle={-0.75}
                maxAzimuthAngle={0.75}
              />
            </>
          ) : (
            <>
              <Exterior active={active} onPick={pick} />
              <OrbitControls makeDefault target={[0, 0, -0.5]} enablePan={false} enableDamping minDistance={10} maxDistance={34} maxPolarAngle={1.25} />
            </>
          )}
          <LabelProjector labels={labels} els={els} />
        </Canvas>
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map((l, i) =>
            l.action ? (
              <button
                key={l.id}
                ref={(el) => {
                  els.current[i] = el;
                }}
                type="button"
                className={`campus-tag pointer-events-auto absolute left-0 top-0 ${l.active ? "campus-tag-active" : ""}`}
                style={{ visibility: "hidden" }}
                aria-label={l.ariaLabel}
                onClick={l.action}
              >
                {l.accent && <span className="campus-tag-dot" style={{ background: l.accent }} aria-hidden="true" />}
                {l.text}
              </button>
            ) : (
              <span
                key={l.id}
                ref={(el) => {
                  els.current[i] = el;
                }}
                className="campus-tag campus-tag-info absolute left-0 top-0"
                style={{ visibility: "hidden" }}
              >
                {l.accent && <span className="campus-tag-dot" style={{ background: l.accent }} aria-hidden="true" />}
                {l.text}
              </span>
            ),
          )}
        </div>
      </div>
      <p className="text-sm text-muted">{t("campus.controlsHint")}</p>
    </div>
  );
}
