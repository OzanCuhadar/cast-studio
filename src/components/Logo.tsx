/** "CAST" in the slowly shifting brand gradient, "Studio" in ink. Compact: just "C". */
export function Logo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span
        className="flex size-9 items-center justify-center rounded-xl bg-brand text-lg font-extrabold text-white shadow-sm"
        aria-label="CAST Studio"
      >
        C
      </span>
    );
  }
  return (
    <span className="text-xl font-extrabold tracking-tight">
      <span className="text-brand animate-hue">CAST</span>{' '}
      <span className="font-semibold text-ink">Studio</span>
    </span>
  );
}
