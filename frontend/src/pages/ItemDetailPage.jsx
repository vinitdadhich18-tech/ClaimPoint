import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Button } from '../components/ui/Button';
import { ImageFrame } from '../components/ui/ImageFrame';
import { EmptyState } from '../components/ui/EmptyState';
import { apiRequest, API_BASE_URL } from '../services/api';

export function ItemDetailPage() {
  const { id } = useParams();
  const decodedId = decodeURIComponent(id || '');
  const [item, setItem] = useState(null);

  useEffect(() => {
    apiRequest(`/reports/${encodeURIComponent(decodedId)}`)
      .then((res) => setItem(res.data || null))
      .catch(() => setItem(null));
  }, [decodedId]);

  if (!item) {
    return (
      <EmptyState
        title="Item not found"
        description="This listing may have been removed or is not yet available."
      />
    );
  }

  const canClaim = item.kind === 'found' && item.custody === 'stored';

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Browse', to: '/listings' },
          { label: item.itemName },
        ]}
      />

      <div className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <ImageFrame
            src={
              item.publicImageIds?.[0]
                ? `${API_BASE_URL}/files/${encodeURIComponent(item.publicImageIds[0])}`
                : undefined
            }
            alt={item.itemName}
            className="h-72 w-full"
          />
        </div>
        <div className="space-y-4 md:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={item.kind} />
            <StatusBadge status={item.custody === 'not_applicable' ? item.status : item.custody} />
          </div>
          <h1 className="text-3xl font-semibold">{item.itemName}</h1>
          <p className="text-sm text-[var(--color-muted)]">
            {item.category} · {item.locationName} · {item.eventDate}
          </p>
          <p className="text-base text-[var(--color-charcoal)]">{item.description}</p>

          {item.kind === 'found' && (
            <div className="rounded-[4px] border border-[var(--color-stone)] bg-[var(--color-sage)]/40 p-4 text-sm">
              {item.custody === 'stored'
                ? 'Stored at the college office — claims are open.'
                : 'Awaiting deposit at the office — claims open once received.'}
            </div>
          )}

          <div className="pt-2">
            <Button disabled={!canClaim}>
              {canClaim ? 'Submit Ownership Claim (Phase 4)' : 'Claims Unavailable'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
