import { Inbox } from 'lucide-react';

export function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-[6px] border border-dashed border-[var(--color-stone)] bg-[var(--color-paper)] p-8 text-center">
      <Inbox className="mx-auto h-8 w-8 text-[var(--color-muted)]" aria-hidden="true" />
      <h3 className="mt-3 text-base font-semibold">{title}</h3>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-sm text-[var(--color-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
