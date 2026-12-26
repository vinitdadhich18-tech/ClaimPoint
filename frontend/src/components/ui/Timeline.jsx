export function Timeline({ steps = [] }) {
  return (
    <ol className="space-y-4 border-l border-[var(--color-stone)] pl-5">
      {steps.map((step, i) => (
        <li key={step.title || i} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--color-forest)]"
          />
          <p className="text-sm font-medium text-[var(--color-charcoal)]">{step.title}</p>
          {step.detail && (
            <p className="text-xs text-[var(--color-muted)]">{step.detail}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
