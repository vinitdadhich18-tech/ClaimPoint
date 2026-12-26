import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="rounded-[6px] border border-[var(--color-danger)]/30 bg-[#F9E6E6]/40 p-6">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 text-[var(--color-danger)]" aria-hidden="true" />
        <div>
          <h3 className="text-base font-semibold text-[var(--color-danger)]">{title}</h3>
          {message && <p className="mt-1 text-sm text-[var(--color-charcoal)]">{message}</p>}
          {onRetry && (
            <div className="mt-3">
              <Button variant="secondary" onClick={onRetry}>
                Try again
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
