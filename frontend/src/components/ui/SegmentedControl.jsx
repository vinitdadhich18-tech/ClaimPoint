export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[4px] border border-[var(--color-edge)] bg-[var(--color-paper)] p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[36px] rounded-[3px] px-4 py-1.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-[var(--color-forest)] text-[var(--color-paper)]'
                : 'text-[var(--color-charcoal)] hover:bg-[var(--color-sage)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
