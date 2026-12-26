import { X } from 'lucide-react';

export function Drawer({ open, onClose, title, children }) {
  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="h-full w-full max-w-sm overflow-y-auto border-l border-[var(--color-stone)] bg-[var(--color-paper)] p-6 shadow-lg">
        <div className="flex items-center justify-between border-b border-[var(--color-stone)] pb-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] hover:bg-[var(--color-sage)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
