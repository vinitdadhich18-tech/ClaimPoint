import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Breadcrumbs({ items = [] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-[var(--color-muted)]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            {isLast || !item.to ? (
              <span className={isLast ? 'font-medium text-[var(--color-charcoal)]' : ''}>
                {item.label}
              </span>
            ) : (
              <Link to={item.to} className="hover:text-[var(--color-forest)] hover:underline">
                {item.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
