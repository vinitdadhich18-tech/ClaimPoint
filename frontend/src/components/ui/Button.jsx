import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-[var(--color-forest)] text-[var(--color-paper)] hover:opacity-95 border border-transparent',
  secondary:
    'bg-[var(--color-paper)] text-[var(--color-charcoal)] border border-[var(--color-edge)] hover:bg-[var(--color-sage)]',
  quiet:
    'bg-transparent text-[var(--color-forest)] border border-transparent hover:bg-[var(--color-sage)]',
  danger:
    'bg-[var(--color-danger)] text-[var(--color-paper)] hover:opacity-95 border border-transparent',
};

export function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] px-4 py-2 text-sm font-medium transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-forest)] disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
