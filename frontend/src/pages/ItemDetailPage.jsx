import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Button } from '../components/ui/Button';
import { ImageFrame } from '../components/ui/ImageFrame';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Toast } from '../components/ui/Toast';
import { apiRequest, API_BASE_URL } from '../services/api';

export function ItemDetailPage() {
  const { id } = useParams();
  const decodedId = decodeURIComponent(id || '');
  const [item, setItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [whenLost, setWhenLost] = useState('');
  const [whereLost, setWhereLost] = useState('');
  const [distinguishingFeatures, setDistinguishingFeatures] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [toast, setToast] = useState(null);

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

  const canClaim = item.kind === 'found' && item.status === 'published' && item.custody === 'stored';

  async function handleClaimSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setClaimError('');
    try {
      await apiRequest(`/reports/${encodeURIComponent(item._id)}/claims`, {
        method: 'POST',
        body: JSON.stringify({
          explanation,
          answers: { whenLost, whereLost, distinguishingFeatures },
        }),
      });
      setModalOpen(false);
      setExplanation('');
      setWhenLost('');
      setWhereLost('');
      setDistinguishingFeatures('');
      setToast({ type: 'info', message: 'Ownership claim submitted for office review.' });
    } catch (err) {
      setClaimError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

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
            {item.category} · {item.locationId} · {item.eventDate}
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
            <Button disabled={!canClaim} onClick={() => setModalOpen(true)}>
              {canClaim ? 'Submit Ownership Claim' : 'Claims Unavailable'}
            </Button>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit Ownership Claim">
        <form onSubmit={handleClaimSubmit} className="space-y-4">
          <Textarea
            id="claim-explanation"
            label="Why does this item belong to you?"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            minLength={10}
            required
          />
          <Input
            id="claim-when"
            label="When did you lose it?"
            value={whenLost}
            onChange={(e) => setWhenLost(e.target.value)}
            minLength={2}
            required
          />
          <Input
            id="claim-where"
            label="Where did you lose it?"
            value={whereLost}
            onChange={(e) => setWhereLost(e.target.value)}
            minLength={2}
            required
          />
          <Textarea
            id="claim-features"
            label="Distinguishing features (only the office sees this)"
            value={distinguishingFeatures}
            onChange={(e) => setDistinguishingFeatures(e.target.value)}
            rows={3}
            minLength={2}
            required
          />
          {claimError && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {claimError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Claim'}
            </Button>
          </div>
        </form>
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
