"use client";
import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { BUILDINGS, type BuildingId } from "./buildings";

/** Low-poly overview. Selecting a building opens the same room page as the list. No text rendered in WebGL. */
export function Campus3D({ active, names }: { active: BuildingId | null; names: Record<BuildingId, string> }) {
  const { t } = useT();
  const router = useRouter();
  return (
    <div role="img" aria-label={t("campus.canvasLabel")} className="h-[min(55vh,380px)] w-full overflow-hidden rounded-xl bg-[#0d0f26]">
      <Canvas camera={{ position: [0, 9, 11], fov: 45 }} frameloop="demand" dpr={[1, 1.5]}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[6, 10, 4]} intensity={1} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[16, 12]} />
          <meshStandardMaterial color="#1b1e3d" />
        </mesh>
        {BUILDINGS.map((b) => (
          <mesh
            key={b.id}
            name={names[b.id]}
            position={[b.position[0], b.height / 2, b.position[1]]}
            onClick={(e) => {
              e.stopPropagation();
              if (b.interior) router.push(`/campus?enter=${b.id}#bld-${b.id}`);
              else document.getElementById(`bld-${b.id}`)?.scrollIntoView();
            }}
          >
            <boxGeometry args={[2.2, b.height, 2.2]} />
            <meshStandardMaterial color={b.color} emissive={active === b.id ? "#ffd24d" : "#000"} emissiveIntensity={active === b.id ? 0.5 : 0} />
          </mesh>
        ))}
        <OrbitControls enablePan={false} minDistance={8} maxDistance={22} maxPolarAngle={Math.PI / 2.2} />
      </Canvas>
    </div>
  );
}
