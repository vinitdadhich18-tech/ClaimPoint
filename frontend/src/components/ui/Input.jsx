import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function Input({
  id,
  label,
  error,
  hint,
  type = 'text',
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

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
      <div className="relative">
        <input
          id={id}
          type={inputType}
          aria-invalid={Boolean(error)}
          className={`min-h-[44px] w-full rounded-[4px] border bg-[var(--color-paper)] px-3 py-2 text-base text-[var(--color-charcoal)] placeholder:text-[var(--color-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-forest)] ${
            isPassword ? 'pr-11' : ''
          } ${
            error ? 'border-[var(--color-danger)]' : 'border-[var(--color-edge)]'
          } ${className}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-[4px] text-[var(--color-muted)] hover:bg-[var(--color-sage)]/50 hover:text-[var(--color-charcoal)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-forest)]"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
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
