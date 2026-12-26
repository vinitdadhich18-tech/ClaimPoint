import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { FileUpload } from '../components/ui/FileUpload';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import { MOCK_CATEGORIES, MOCK_LOCATIONS } from '../api/mock/mockData';

const DRAFT_KEY = 'claimpoint_report_draft';

export function ReportFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialKind = searchParams.get('kind') === 'found' ? 'found' : 'lost';

  const [kind, setKind] = useState(initialKind);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState(MOCK_CATEGORIES[0]);
  const [locationId, setLocationId] = useState(MOCK_LOCATIONS[0].id);
  const [locationDetail, setLocationDetail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [description, setDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [noPhotoReason, setNoPhotoReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (saved) {
        if (saved.itemName) setItemName(saved.itemName);
        if (saved.description) setDescription(saved.description);
        if (saved.locationDetail) setLocationDetail(saved.locationDetail);
      }
    } catch {
      // Ignore invalid draft
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ itemName, description, locationDetail })
      );
    } catch {
      // Ignore storage errors
    }
  }, [itemName, description, locationDetail]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          kind,
          itemName,
          category,
          locationId,
          locationDetail,
          eventDate,
          description,
          privateDetails,
          noPhotoReason,
        }),
      });
      localStorage.removeItem(DRAFT_KEY);
      navigate('/dashboard');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl space-y-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6"
    >
      <div>
        <h1 className="text-2xl font-semibold">Report an Item</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Drafts are saved locally; private identifying details are never stored in your browser.
        </p>
      </div>

      <SegmentedControl
        label="Report type"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'lost', label: 'I Lost Something' },
          { value: 'found', label: 'I Found Something' },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="report-name" label="Item Name" value={itemName} onChange={(e) => setItemName(e.target.value)} required />
        <Select id="report-category" label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={MOCK_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <Select id="report-location" label="Campus Location" value={locationId} onChange={(e) => setLocationId(e.target.value)} options={MOCK_LOCATIONS.map((l) => ({ value: l.id, label: l.name }))} />
        <Input id="report-date" type="date" label={kind === 'lost' ? 'Date Lost' : 'Date Found'} value={eventDate} onChange={(e) => setEventDate(e.target.value)} required />
      </div>

      <Input id="report-loc-detail" label="Exact Spot / Landmark (optional)" value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)} />

      <Textarea
        id="report-desc"
        label="Public Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        hint="Do not include ID numbers, card numbers, or secret identifying marks here."
        required
      />

      {kind === 'found' && (
        <div className="space-y-4 rounded-[4px] border border-[var(--color-stone)] bg-[var(--color-ivory)] p-4">
          <FileUpload label="Photo of Found Item (do not photograph ID or card numbers)" />
          <Input id="no-photo-reason" label="Or state why it cannot be photographed" value={noPhotoReason} onChange={(e) => setNoPhotoReason(e.target.value)} />
          <Textarea id="private-details" label="Private Identifying Details (only the college office sees this)" value={privateDetails} onChange={(e) => setPrivateDetails(e.target.value)} rows={3} />
        </div>
      )}

      <div className="sticky bottom-4 flex justify-end bg-[var(--color-paper)] pt-2">
        <Button type="submit" loading={loading}>
          Submit Report
        </Button>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </form>
  );
}
