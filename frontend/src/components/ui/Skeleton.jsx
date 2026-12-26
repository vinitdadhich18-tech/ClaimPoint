export function Skeleton({ className = 'h-4 w-full' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[4px] bg-[var(--color-stone)]/60 ${className}`}
    />
  );
}
