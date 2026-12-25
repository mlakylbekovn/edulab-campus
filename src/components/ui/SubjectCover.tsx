/**
 * Decorative cover of a course: every subject has its own colour field and drawing.
 * Hidden in the high-contrast theme; the subject is always written next to it.
 */
const ART: Record<string, { bg: string; art: React.ReactNode }> = {
  chemistry: {
    bg: "#0d7d74",
    art: (
      <>
        <circle cx="262" cy="30" r="78" fill="#12958a" />
        <circle cx="40" cy="128" r="46" fill="#0a6a62" />
        <path d="M184 22h34v42l40 66a14 14 0 0 1-12 22h-90a14 14 0 0 1-12-22l40-66z" fill="#d9fbf6" />
        <path d="M167 92h68l23 38a14 14 0 0 1-12 22h-90a14 14 0 0 1-12-22z" fill="#ffc857" />
        <path d="M201 92h34l23 38a14 14 0 0 1-12 22h-45z" fill="#f2ae2e" />
        <rect x="176" y="14" width="50" height="12" rx="6" fill="#fff" />
        <circle cx="186" cy="122" r="7" fill="#fff3d1" />
        <circle cx="214" cy="110" r="5" fill="#fff3d1" />
        <g fill="none" stroke="#a7f0e6" strokeWidth="4">
          <ellipse cx="76" cy="72" rx="50" ry="19" />
          <ellipse cx="76" cy="72" rx="50" ry="19" transform="rotate(60 76 72)" />
          <ellipse cx="76" cy="72" rx="50" ry="19" transform="rotate(120 76 72)" />
        </g>
        <circle cx="76" cy="72" r="11" fill="#ff8f6b" />
        <circle cx="126" cy="72" r="6" fill="#fff" />
        <circle cx="51" cy="29" r="6" fill="#fff" />
      </>
    ),
  },
  physics: {
    bg: "#2757c9",
    art: (
      <>
        <circle cx="286" cy="22" r="64" fill="#ffc857" />
        <path d="M0 160v-32l150-46 170 56v22z" fill="#1c419c" />
        <path d="M0 160v-20l150-46 170 54v12z" fill="#163684" />
        <g transform="rotate(-17 96 84)">
          <rect x="56" y="62" width="84" height="38" rx="8" fill="#ff8f6b" />
          <rect x="56" y="84" width="84" height="16" rx="8" fill="#ea7350" />
          <circle cx="76" cy="104" r="11" fill="#0f2559" />
          <circle cx="120" cy="104" r="11" fill="#0f2559" />
          <circle cx="76" cy="104" r="4" fill="#cfe0ff" />
          <circle cx="120" cy="104" r="4" fill="#cfe0ff" />
          <path d="M150 80h44m-14-12 16 12-16 12" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path d="M232 24v46" stroke="#cfe0ff" strokeWidth="4" />
        <circle cx="232" cy="82" r="14" fill="#cfe0ff" />
      </>
    ),
  },
  math: {
    bg: "#c4461f",
    art: (
      <>
        <rect x="190" y="-30" width="170" height="220" fill="#d95a2f" />
        <g stroke="#ffd9c7" strokeOpacity=".45" strokeWidth="2">
          <path d="M20 36h280M20 68h280M20 100h280M20 132h280M60 10v140M110 10v140M160 10v140M210 10v140M260 10v140" />
        </g>
        <path d="M34 26c30 150 96 150 126 0" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
        <path d="M200 134 292 40v94z" fill="#ffc857" />
        <path d="M246 87 292 40v94h-46z" fill="#f2ae2e" />
        <circle cx="97" cy="138" r="9" fill="#ffc857" />
      </>
    ),
  },
  languages: {
    bg: "#7a3fb8",
    art: (
      <>
        <circle cx="30" cy="20" r="74" fill="#8d52cb" />
        <path d="M54 30h118a18 18 0 0 1 18 18v42a18 18 0 0 1-18 18h-70l-30 26v-26H54a18 18 0 0 1-18-18V48a18 18 0 0 1 18-18z" fill="#fff" />
        <path d="M186 66h84a16 16 0 0 1 16 16v34a16 16 0 0 1-16 16h-6v20l-24-20h-54a16 16 0 0 1-16-16V82a16 16 0 0 1 16-16z" fill="#ffc857" />
        <text x="66" y="86" fontSize="46" fontWeight="800" fill="#7a3fb8" fontFamily="Noto Sans, sans-serif">Әә</text>
        <text x="192" y="113" fontSize="34" fontWeight="800" fill="#4a2175" fontFamily="Noto Sans, sans-serif">Abc</text>
      </>
    ),
  },
};

export function SubjectCover({ subject, className = "" }: { subject: string; className?: string }) {
  const a = ART[subject] ?? ART.chemistry;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" className={`cover ${className}`} style={{ background: a.bg }}>
      {a.art}
    </svg>
  );
}
