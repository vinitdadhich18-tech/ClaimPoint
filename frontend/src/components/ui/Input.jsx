export function Input({
  id,
  label,
  error,
  hint,
  className = '',
  ...props
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-sm font-medium text-[var(--color-charcoal)]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        aria-invalid={Boolean(error)}
        className={`min-h-[44px] rounded-[4px] border bg-[var(--color-paper)] px-3 py-2 text-base text-[var(--color-charcoal)] placeholder:text-[var(--color-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-forest)] ${
          error ? 'border-[var(--color-danger)]' : 'border-[var(--color-edge)]'
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-xs text-[var(--color-muted)]">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
