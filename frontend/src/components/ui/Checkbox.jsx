export function Checkbox({ id, label, checked, onChange, ...props }) {
  return (
    <label
      htmlFor={id}
      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[var(--color-charcoal)]"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded-[2px] border-[var(--color-edge)] accent-[var(--color-forest)]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
