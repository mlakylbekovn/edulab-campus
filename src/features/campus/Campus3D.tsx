"use client";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useT } from "@/lib/i18n/client";
import { prefersReducedMotion } from "@/features/lab/webgl";
import { BUILDINGS, type BuildingId } from "./buildings";
import { buildingAnchor, Exterior, fadeOccluders } from "./scene/Exterior";
import { Room, ROOM_ANCHORS, ROOM_CAMERA, type RoomKind, type RoomSpot } from "./scene/Rooms";
import { campusWorld, roomWorld } from "./scene/walk";
import { Walker, type WalkInput } from "./scene/Walker";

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
  const [mode, setMode] = useState<"walk" | "look">("walk");
  const [near, setNear] = useState<string | null>(null);
  const input = useRef<WalkInput>({ up: false, down: false, left: false, right: false });
  const world = useMemo(() => (room ? roomWorld(room) : campusWorld()), [room]);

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

  // What the character can do where it stands: enter a building or open a room object.
  const nearAction: { text: string; run: (() => void) | null } | null = (() => {
    if (!near || mode !== "walk") return null;
    if (room) {
      const spot = (rooms[room] ?? [])[Number(near)];
      return spot ? { text: spot.label, run: spot.href ? () => go(spot.href!) : null } : null;
    }
    const b = BUILDINGS.find((x) => x.id === near);
    if (!b) return null;
    return b.interior ? { text: `${t("campus.enter")}: ${names[b.id]}`, run: () => pick(b) } : { text: names[b.id], run: null };
  })();

  const KEYS: Record<string, keyof WalkInput> = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
  const onKey = (e: React.KeyboardEvent, down: boolean) => {
    if (mode !== "walk") return;
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      input.current[dir] = down;
      return;
    }
    if (down && (e.code === "Enter" || e.code === "KeyE") && e.target === e.currentTarget && nearAction?.run) {
      e.preventDefault();
      nearAction.run();
    }
  };
  const stopAll = () => {
    input.current = { up: false, down: false, left: false, right: false };
  };
  const hold = (dir: keyof WalkInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      input.current[dir] = true;
    },
    onPointerUp: () => (input.current[dir] = false),
    onPointerCancel: () => (input.current[dir] = false),
    onLostPointerCapture: () => (input.current[dir] = false),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        input.current[dir] = true;
      }
    },
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.stopPropagation();
        input.current[dir] = false;
      }
    },
  });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {room && (
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => router.push("/campus?view=3d", { scroll: false })}>
            ← {t("campus.backToCampus")}
          </button>
        )}
        <div role="group" aria-label={t("campus.mode")} className="flex gap-1">
          <button type="button" className={`btn btn-sm ${mode === "walk" ? "btn-primary" : "btn-ghost"}`} aria-pressed={mode === "walk"} onClick={() => setMode("walk")}>
            <span aria-hidden="true">🚶</span> {t("campus.mode.walk")}
          </button>
          <button type="button" className={`btn btn-sm ${mode === "look" ? "btn-primary" : "btn-ghost"}`} aria-pressed={mode === "look"} onClick={() => (stopAll(), setNear(null), setMode("look"))}>
            <span aria-hidden="true">🔭</span> {t("campus.mode.look")}
          </button>
        </div>
        {room && <p className="text-sm text-muted">{t("campus.roomHint")}</p>}
      </div>
      <div
        role="group"
        aria-label={room ? t("campus.roomLabel", { name: names[room] }) : t("campus.canvasLabel")}
        aria-describedby="campus-walk-hint"
        tabIndex={mode === "walk" ? 0 : undefined}
        onKeyDown={(e) => onKey(e, true)}
        onKeyUp={(e) => onKey(e, false)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) stopAll();
        }}
        className="campus-stage relative h-[min(70vh,540px)] w-full overflow-hidden rounded-2xl"
      >
        <Canvas
          key={`${room ?? "campus"}-${mode}`}
          shadows
          dpr={[1, 1.75]}
          frameloop={mode === "walk" || (animate && (room === "lab" || room === "ai")) ? "always" : "demand"}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: room === "ai" ? 1.1 : 1 }}
          camera={room ? { position: ROOM_CAMERA[room], fov: 45 } : { position: [0, 15, 21], fov: 40 }}
          onPointerMissed={resetCursor}
        >
          {room ? (
            <>
              <color attach="background" args={[room === "ai" ? "#05071a" : "#dfe7f1"]} />
              <Room kind={room} spots={rooms[room] ?? []} onGo={go} animate={animate} />
              {mode === "walk" && <Walker world={world} input={input} animate={animate} onNear={setNear} />}
              {mode === "look" && <OrbitControls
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
              />}
            </>
          ) : (
            <>
              <Exterior active={active} onPick={pick} />
              {mode === "walk" ? (
                <Walker world={world} input={input} animate={animate} onNear={setNear} onMove={fadeOccluders} />
              ) : (
                <OrbitControls makeDefault target={[0, 0, -0.5]} enablePan={false} enableDamping minDistance={10} maxDistance={34} maxPolarAngle={1.25} />
              )}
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
        {mode === "walk" && (
          <>
            {nearAction && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-28">
                {nearAction.run ? (
                  <button type="button" className="btn btn-primary btn-lg pointer-events-auto" onClick={nearAction.run}>
                    {nearAction.text} <kbd className="campus-kbd" aria-hidden="true">Enter</kbd>
                  </button>
                ) : (
                  <span className="campus-tag campus-tag-info">{nearAction.text}</span>
                )}
              </div>
            )}
            <div role="group" aria-label={t("campus.move")} className="campus-pad absolute bottom-3 right-3 grid grid-cols-3 gap-1">
              <span />
              <button type="button" className="btn btn-secondary campus-pad-btn" aria-label={t("campus.move.up")} {...hold("up")}>▲</button>
              <span />
              <button type="button" className="btn btn-secondary campus-pad-btn" aria-label={t("campus.move.left")} {...hold("left")}>◀</button>
              <button type="button" className="btn btn-secondary campus-pad-btn" aria-label={t("campus.move.down")} {...hold("down")}>▼</button>
              <button type="button" className="btn btn-secondary campus-pad-btn" aria-label={t("campus.move.right")} {...hold("right")}>▶</button>
            </div>
          </>
        )}
      </div>
      <p id="campus-walk-hint" className="text-sm text-muted">
        {mode === "walk" ? t("campus.walkHint") : t("campus.controlsHint")}
      </p>
    </div>
  );
}
