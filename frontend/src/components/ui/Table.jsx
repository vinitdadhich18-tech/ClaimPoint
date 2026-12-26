export function Table({ columns = [], rows = [], keyField = 'id' }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="hidden border-b border-[var(--color-stone)] text-xs uppercase tracking-wide text-[var(--color-muted)] md:table-header-group">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="py-3 pr-4 font-medium">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-stone)]">
          {rows.map((row) => (
            <tr key={row[keyField]} className="block py-3 md:table-row md:py-0">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className="block py-1 md:table-cell md:py-3 md:pr-4 tabular-nums"
                >
                  <span className="mr-2 font-medium text-[var(--color-muted)] md:hidden">
                    {col.label}:
                  </span>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
