import { Image as ImageIcon } from 'lucide-react';

export function ImageFrame({ src, alt, className = 'h-48 w-full' }) {
  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-[4px] border border-[var(--color-stone)] bg-[var(--color-sage)]/40 text-[var(--color-muted)] ${className}`}
      >
        <ImageIcon className="h-7 w-7" aria-hidden="true" />
        <span className="mt-1 text-xs">No photo</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`rounded-[4px] border border-[var(--color-stone)] object-cover ${className}`}
    />
  );
}
