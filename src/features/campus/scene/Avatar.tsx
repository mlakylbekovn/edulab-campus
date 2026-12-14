"use client";
import { RoundedBox } from "@react-three/drei";
import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";

export type AvatarHandle = {
  root: THREE.Group | null;
  /** Walking pose: phase in radians, amount 0 (standing) … 1 (full stride). */
  pose: (phase: number, amount: number) => void;
};

const SKIN = "#f0c8a0";
const HAIR = "#3b2a20";
const SHIRT = "#14b8a6";
const JEANS = "#2f4a8a";
const SHOES = "#f4f4f5";
const BAG = "#f59e0b";

/** Low-poly student with a backpack. Faces +z. About 1.3 m tall. */
export const Avatar = forwardRef<AvatarHandle, { position?: [number, number, number] }>(function Avatar({ position = [0, 0, 0] }, ref) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);

  useImperativeHandle(ref, () => ({
    get root() {
      return root.current;
    },
    pose(phase, amount) {
      const s = Math.sin(phase) * 0.65 * amount;
      if (legL.current) legL.current.rotation.x = s;
      if (legR.current) legR.current.rotation.x = -s;
      if (armL.current) armL.current.rotation.x = -s * 0.8;
      if (armR.current) armR.current.rotation.x = s * 0.8;
      if (body.current) body.current.position.y = Math.abs(Math.cos(phase)) * 0.035 * amount;
    },
  }));

  const leg = (x: number, r: React.RefObject<THREE.Group | null>) => (
    <group ref={r} position={[x, 0.58, 0]}>
      <mesh castShadow position={[0, -0.27, 0]}>
        <capsuleGeometry args={[0.075, 0.38, 4, 10]} />
        <meshStandardMaterial color={JEANS} roughness={0.8} />
      </mesh>
      <RoundedBox args={[0.15, 0.08, 0.24]} radius={0.03} position={[0, -0.54, 0.04]} castShadow>
        <meshStandardMaterial color={SHOES} roughness={0.6} />
      </RoundedBox>
    </group>
  );
  const arm = (x: number, r: React.RefObject<THREE.Group | null>) => (
    <group ref={r} position={[x, 1.02, 0]}>
      <mesh castShadow position={[0, -0.22, 0]}>
        <capsuleGeometry args={[0.06, 0.32, 4, 10]} />
        <meshStandardMaterial color={SHIRT} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, -0.45, 0]}>
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
    </group>
  );

  return (
    <group ref={root} position={position}>
      {/* soft round shadow so the character reads well even without shadow maps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.32, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {leg(-0.1, legL)}
        {leg(0.1, legR)}
        <RoundedBox args={[0.42, 0.5, 0.26]} radius={0.08} position={[0, 0.82, 0]} castShadow>
          <meshStandardMaterial color={SHIRT} roughness={0.7} />
        </RoundedBox>
        <RoundedBox args={[0.32, 0.36, 0.14]} radius={0.05} position={[0, 0.86, -0.19]} castShadow>
          <meshStandardMaterial color={BAG} roughness={0.6} />
        </RoundedBox>
        {arm(-0.27, armL)}
        {arm(0.27, armR)}
        <mesh castShadow position={[0, 1.08, 0]}>
          <cylinderGeometry args={[0.06, 0.07, 0.1, 10]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0, 1.3, 0]}>
          <sphereGeometry args={[0.22, 24, 24]} />
          <meshStandardMaterial color={SKIN} roughness={0.55} />
        </mesh>
        <mesh castShadow position={[0, 1.37, -0.02]} rotation={[-0.25, 0, 0]}>
          <sphereGeometry args={[0.235, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.9]} />
          <meshStandardMaterial color={HAIR} roughness={0.8} />
        </mesh>
        {[-0.075, 0.075].map((x) => (
          <mesh key={x} position={[x, 1.31, 0.195]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color="#1f2937" roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 1.22, 0.2]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.045, 0.01, 6, 16, Math.PI]} />
          <meshStandardMaterial color="#b45309" />
        </mesh>
      </group>
    </group>
  );
});
