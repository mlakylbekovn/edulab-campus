"use client";
import type { ParticleKind } from "./atom-model";

/**
 * Labelled SVG diagram (decorative to assistive tech: the same information is given as text
 * and all interaction happens through the DOM controls). Selection is highlighted with
 * a thicker outline and a text marker, not colour alone.
 */
export function AtomDiagram2D({ selected, onSelect, labels }: { selected: ParticleKind | null; onSelect: (k: ParticleKind) => void; labels: Record<ParticleKind, string> }) {
  const nucleus: { x: number; y: number; k: ParticleKind }[] = [];
  const ring = [
    [0, 0], [14, 4], [-12, 8], [6, -14], [-8, -10], [16, -10],
    [-16, -2], [2, 14], [10, 14], [-4, 4], [12, -2], [-12, 14],
  ];
  ring.forEach(([dx, dy], i) => nucleus.push({ x: 150 + dx, y: 150 + dy, k: i % 2 === 0 ? "proton" : "neutron" }));
  const electrons = [
    ...[0, 180].map((a) => ({ r: 62, a })),
    ...[45, 135, 225, 315].map((a) => ({ r: 112, a })),
  ];
  const sel = (k: ParticleKind) => selected === k;
  const stroke = (k: ParticleKind) => (sel(k) ? "var(--focus)" : "var(--bg)");
  const width = (k: ParticleKind) => (sel(k) ? 3 : 1);
  return (
    <svg viewBox="0 0 300 300" className="mx-auto block w-full max-w-sm" aria-hidden="true" focusable="false">
      <circle cx="150" cy="150" r="62" fill="none" stroke="var(--muted)" strokeDasharray="4 4" />
      <circle cx="150" cy="150" r="112" fill="none" stroke="var(--muted)" strokeDasharray="4 4" />
      <g onClick={() => onSelect("neutron")} style={{ cursor: "pointer" }}>
        {nucleus
          .filter((p) => p.k === "neutron")
          .map((p, i) => (
            <circle key={`n${i}`} cx={p.x} cy={p.y} r="9" fill="#9aa0c8" stroke={stroke("neutron")} strokeWidth={width("neutron")} />
          ))}
      </g>
      <g onClick={() => onSelect("proton")} style={{ cursor: "pointer" }}>
        {nucleus
          .filter((p) => p.k === "proton")
          .map((p, i) => (
            <g key={`p${i}`}>
              <circle cx={p.x} cy={p.y} r="9" fill="#ff7a7a" stroke={stroke("proton")} strokeWidth={width("proton")} />
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#2a0000">
                +
              </text>
            </g>
          ))}
      </g>
      <g onClick={() => onSelect("electron")} style={{ cursor: "pointer" }}>
        {electrons.map((e, i) => {
          const x = 150 + e.r * Math.cos((e.a * Math.PI) / 180);
          const y = 150 + e.r * Math.sin((e.a * Math.PI) / 180);
          return (
            <g key={`e${i}`}>
              <circle cx={x} cy={y} r="8" fill="#2dd4bf" stroke={stroke("electron")} strokeWidth={width("electron")} />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#002a26">
                −
              </text>
            </g>
          );
        })}
      </g>
      <text x="150" y="292" textAnchor="middle" fontSize="13" fill="var(--text)">
        {selected ? `▶ ${labels[selected]}` : ""}
      </text>
    </svg>
  );
}
