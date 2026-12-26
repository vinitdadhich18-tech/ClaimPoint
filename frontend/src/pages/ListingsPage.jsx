import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Drawer } from '../components/ui/Drawer';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { MOCK_REPORTS, MOCK_CATEGORIES, MOCK_LOCATIONS } from '../api/mock/mockData';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export function ListingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const kind = searchParams.get('kind') || 'all';
  const category = searchParams.get('category') || 'all';
  const location = searchParams.get('location') || 'all';
  const sort = searchParams.get('sort') || 'newest';

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  }

  function clearAll() {
    setSearchParams({});
  }

  const items = useMemo(() => {
    const source = USE_MOCKS ? MOCK_REPORTS : [];
    return source
      .filter((item) => (kind === 'all' ? true : item.kind === kind))
      .filter((item) => (category === 'all' ? true : item.category === category))
      .filter((item) => (location === 'all' ? true : item.locationId === location))
      .filter((item) =>
        q ? item.itemName.toLowerCase().includes(q.toLowerCase()) : true
      )
      .sort((a, b) =>
        sort === 'oldest'
          ? a.eventDate.localeCompare(b.eventDate)
          : b.eventDate.localeCompare(a.eventDate)
      );
  }, [q, kind, category, location, sort]);

  const filterControls = (
    <div className="space-y-4">
      <Input
        id="filter-q"
        label="Keyword"
        placeholder="Search item name..."
        value={q}
        onChange={(e) => updateParam('q', e.target.value)}
      />
      <Select
        id="filter-kind"
        label="Type"
        value={kind}
        onChange={(e) => updateParam('kind', e.target.value)}
        options={[
          { value: 'all', label: 'All items' },
          { value: 'lost', label: 'Lost' },
          { value: 'found', label: 'Found' },
        ]}
      />
      <Select
        id="filter-category"
        label="Category"
        value={category}
        onChange={(e) => updateParam('category', e.target.value)}
        options={[
          { value: 'all', label: 'All categories' },
          ...MOCK_CATEGORIES.map((c) => ({ value: c, label: c })),
        ]}
      />
      <Select
        id="filter-location"
        label="Location"
        value={location}
        onChange={(e) => updateParam('location', e.target.value)}
        options={[
          { value: 'all', label: 'All locations' },
          ...MOCK_LOCATIONS.map((l) => ({ value: l.id, label: l.name })),
        ]}
      />
      <Button variant="quiet" onClick={clearAll} className="w-full">
        Clear all filters
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-stone)] pb-4">
        <div>
          <h1 className="text-3xl font-semibold">Campus Ledger</h1>
          <p className="tabular-nums text-sm text-[var(--color-muted)]">
            {items.length} {items.length === 1 ? 'item' : 'items'} shown
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            id="sort-select"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
            ]}
          />
          <Button
            variant="secondary"
            className="md:hidden"
            onClick={() => setDrawerOpen(true)}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Filters
          </Button>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-12">
        <aside className="hidden md:col-span-3 md:block">{filterControls}</aside>
        <div className="md:col-span-9">
          {items.length === 0 ? (
            <EmptyState
              title="No matching items"
              description="Try adjusting or clearing your filters."
              action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>}
            />
          ) : (
            <div className="divide-y divide-[var(--color-stone)] border-y border-[var(--color-stone)] bg-[var(--color-paper)]">
              {items.map((item) => (
                <Link
                  key={item._id}
                  to={`/items/${encodeURIComponent(item._id)}`}
                  className="flex flex-col justify-between gap-3 p-4 hover:bg-[var(--color-sage)]/30 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.kind} />
                      <span className="font-medium">{item.itemName}</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      {item.category} · {item.locationName} · {item.eventDate}
                    </p>
                  </div>
                  <StatusBadge status={item.custody === 'not_applicable' ? item.status : item.custody} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Filters">
        {filterControls}
      </Drawer>
    </div>
  );
}
