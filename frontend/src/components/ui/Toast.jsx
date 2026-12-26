import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export function Toast({ message, type = 'info', onClose }) {
  if (!message) return null;
  const isError = type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-[4px] border px-4 py-3 shadow-lg ${
        isError
          ? 'border-[var(--color-danger)] bg-[#F9E6E6] text-[var(--color-danger)]'
          : 'border-[var(--color-forest)] bg-[var(--color-paper)] text-[var(--color-charcoal)]'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-forest)]" aria-hidden="true" />
      )}
      <span className="text-sm font-medium">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="ml-2 rounded p-1 hover:bg-black/5"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
