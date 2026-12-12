/** Original mark: three redaction bars, the middle one resolved in emerald. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <rect x="2" y="3.5" width="20" height="4.5" rx="1" className="fill-ink" />
      <rect x="2" y="9.75" width="11" height="4.5" rx="1" className="fill-primary" />
      <rect x="15" y="9.75" width="7" height="4.5" rx="1" className="fill-ink/25" />
      <rect x="2" y="16" width="15" height="4.5" rx="1" className="fill-ink" />
    </svg>
  );
}
