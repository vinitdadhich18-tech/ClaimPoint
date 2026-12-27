import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { FileUpload } from '../components/ui/FileUpload';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { apiRequest, API_BASE_URL } from '../services/api';
import { CATEGORIES, CAMPUS_LOCATIONS } from '../constants/catalog';

const DRAFT_KEY = 'claimpoint_report_draft';

export function ReportFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialKind = searchParams.get('kind') === 'found' ? 'found' : 'lost';

  const [kind, setKind] = useState(initialKind);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [locationId, setLocationId] = useState(CAMPUS_LOCATIONS[0].id);
  const [locationDetail, setLocationDetail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [description, setDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [noPhotoReason, setNoPhotoReason] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [createdReportId, setCreatedReportId] = useState(null);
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
    let reportId = createdReportId;
    try {
      if (!reportId) {
        const res = await apiRequest('/reports', {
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
        reportId = res.data._id;
        setCreatedReportId(reportId);
      }

      if (selectedFile) {
        const formData = new FormData();
        formData.append('images', selectedFile);
        const uploadRes = await fetch(
          `${API_BASE_URL}/files/reports/${encodeURIComponent(reportId)}`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'ClaimPoint' },
            body: formData,
          }
        );
        if (!uploadRes.ok) {
          const errPayload = await uploadRes.json().catch(() => null);
          throw new Error(
            `Report created, but photo upload failed: ${errPayload?.error?.message || uploadRes.status}`
          );
        }
      }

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
        <Select id="report-category" label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <Select id="report-location" label="Campus Location" value={locationId} onChange={(e) => setLocationId(e.target.value)} options={CAMPUS_LOCATIONS.map((l) => ({ value: l.id, label: l.name }))} />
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

      <FileUpload
        label={
          kind === 'found'
            ? 'Photo of Found Item (do not photograph ID or card numbers)'
            : 'Photo of Lost Item (optional)'
        }
        onFileSelect={setSelectedFile}
      />

      {kind === 'found' && (
        <div className="space-y-4 rounded-[4px] border border-[var(--color-stone)] bg-[var(--color-ivory)] p-4">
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
