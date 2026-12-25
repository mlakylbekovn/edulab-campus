export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-extrabold">
      <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" className="shrink-0">
        <rect width="32" height="32" rx="9" fill="url(#lg)" />
        <circle cx="16" cy="16" r="3" fill="#fff" />
        <ellipse cx="16" cy="16" rx="11" ry="4.5" fill="none" stroke="#2dd4bf" strokeWidth="1.6" />
        <ellipse cx="16" cy="16" rx="11" ry="4.5" fill="none" stroke="#fff" strokeWidth="1.2" transform="rotate(60 16 16)" />
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="32" y2="32">
            <stop stopColor="#4d66ee" />
            <stop offset="1" stopColor="#3546cb" />
          </linearGradient>
        </defs>
      </svg>
      <span className={compact ? "max-sm:sr-only" : ""}>EduLab Campus</span>
    </span>
  );
}
