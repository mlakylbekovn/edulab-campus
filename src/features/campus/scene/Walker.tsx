"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Avatar, type AvatarHandle } from "./Avatar";
import { blocked, nearestSpot, type WalkWorld } from "./walk";

export type WalkInput = { up: boolean; down: boolean; left: boolean; right: boolean };

const SPEED = 3.2; // m/s

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * The walking character: reads the arrow/WASD/on-screen input, moves with simple collisions,
 * follows it with the camera and reports the spot it is standing next to.
 * Up = away from the camera, so the controls never change direction.
 */
export function Walker({
  world,
  input,
  animate,
  onNear,
  onMove,
}: {
  world: WalkWorld;
  input: React.RefObject<WalkInput>;
  animate: boolean;
  onNear: (id: string | null) => void;
  /** Called every frame with the camera and character positions (e.g. to fade buildings in the way). */
  onMove?: (camX: number, camZ: number, x: number, z: number) => void;
}) {
  const avatar = useRef<AvatarHandle>(null);
  const s = useRef({ x: world.start[0], z: world.start[1], face: world.startFacing, phase: 0, amount: 0, near: null as string | null });
  const { camera } = useThree();
  const desired = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const [fx, fy, fz] = world.follow;
    camera.position.set(s.current.x + fx, fy, s.current.z + fz);
    camera.lookAt(s.current.x, 0.9, s.current.z);
  }, [camera, world]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.12);
    const st = s.current;
    const i = input.current;
    let vx = (i.right ? 1 : 0) - (i.left ? 1 : 0);
    let vz = (i.down ? 1 : 0) - (i.up ? 1 : 0);
    const len = Math.hypot(vx, vz);
    if (len > 0) {
      vx /= len;
      vz /= len;
      const step = SPEED * dt;
      // move along each axis separately, so the character slides along walls instead of sticking
      if (!blocked(world, st.x + vx * step, st.z)) st.x += vx * step;
      if (!blocked(world, st.x, st.z + vz * step)) st.z += vz * step;
      st.face = lerpAngle(st.face, Math.atan2(vx, vz), 1 - Math.exp(-dt * 14));
    }
    st.amount = len > 0 ? Math.min(1, st.amount + dt * 6) : Math.max(0, st.amount - dt * 6);
    if (animate) {
      st.phase += dt * 11 * st.amount;
      avatar.current?.pose(st.phase, st.amount);
    }
    const root = avatar.current?.root;
    if (root) {
      root.position.set(st.x, 0, st.z);
      root.rotation.y = st.face;
    }
    const [fx, fy, fz] = world.follow;
    desired.set(st.x + fx, fy, st.z + fz);
    camera.position.lerp(desired, animate ? 1 - Math.exp(-dt * 5) : 1);
    camera.lookAt(st.x, 0.9, st.z);
    onMove?.(camera.position.x, camera.position.z, st.x, st.z);

    const near = nearestSpot(world, st.x, st.z)?.id ?? null;
    if (near !== st.near) {
      st.near = near;
      onNear(near);
    }
  });

  return <Avatar ref={avatar} position={[world.start[0], 0, world.start[1]]} />;
}
