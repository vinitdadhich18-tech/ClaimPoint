export function Tabs({ tabs, activeId, onChange }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b border-[var(--color-stone)]">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`min-h-[44px] border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              active
                ? 'border-[var(--color-forest)] text-[var(--color-forest)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-charcoal)]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
