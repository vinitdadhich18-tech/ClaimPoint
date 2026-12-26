import { useState } from 'react';
import { Tabs } from '../components/ui/Tabs';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { apiRequest } from '../services/api';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'redact', label: 'Image Redaction' },
  { id: 'handover', label: 'Handover Counter' },
  { id: 'audit', label: 'Audit Logs' },
];

export function AdminPage() {
  const [tab, setTab] = useState('overview');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('password');
  const [authed, setAuthed] = useState(false);
  const [toast, setToast] = useState(null);
  const [redactReportId, setRedactReportId] = useState('');
  const [redactFileId, setRedactFileId] = useState('');
  const [regionX, setRegionX] = useState(20);
  const [regionY, setRegionY] = useState(20);
  const [regionW, setRegionW] = useState(120);
  const [regionH, setRegionH] = useState(60);
  const [redactedFileId, setRedactedFileId] = useState('');

  async function handleRedact(e) {
    e.preventDefault();
    try {
      const res = await apiRequest(`/admin/reports/${encodeURIComponent(redactReportId)}/redact`, {
        method: 'POST',
        body: JSON.stringify({
          fileId: redactFileId,
          regions: [{ x: Number(regionX), y: Number(regionY), width: Number(regionW), height: Number(regionH) }],
        }),
      });
      setRedactedFileId(res.data.publicFileId);
      setToast({ type: 'info', message: 'Public redacted image generated.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handlePasswordStep(e) {
    e.preventDefault();
    try {
      await apiRequest('/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStep('otp');
      setToast({ type: 'info', message: 'OTP sent to admin email.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handleOtpStep(e) {
    e.preventDefault();
    try {
      await apiRequest('/admin/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ code: otp }),
      });
      setAuthed(true);
      setToast({ type: 'info', message: 'Super Admin session active.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-md space-y-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6">
        <h1 className="text-2xl font-semibold">Super Admin Sign In</h1>
        {step === 'password' ? (
          <form className="space-y-4" onSubmit={handlePasswordStep}>
            <Input id="admin-email" type="email" label="Admin Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input id="admin-pass" type="password" label="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" className="w-full">Continue to OTP</Button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={handleOtpStep}>
            <Input id="admin-otp" label="6-Digit Admin OTP" value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} required />
            <Button type="submit" className="w-full">Verify &amp; Enter</Button>
          </form>
        )}
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Campus Office Administration</h1>
      <Tabs tabs={ADMIN_TABS} activeId={tab} onChange={setTab} />
      {tab === 'redact' ? (
        <form onSubmit={handleRedact} className="max-w-lg space-y-4 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-5">
          <h2 className="text-lg font-semibold">Redact Found-Item Photo</h2>
          <Input id="red-rep" label="Report ID" value={redactReportId} onChange={(e) => setRedactReportId(e.target.value)} required />
          <Input id="red-file" label="Original File ID" value={redactFileId} onChange={(e) => setRedactFileId(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Input id="rx" type="number" label="X" value={regionX} onChange={(e) => setRegionX(e.target.value)} />
            <Input id="ry" type="number" label="Y" value={regionY} onChange={(e) => setRegionY(e.target.value)} />
            <Input id="rw" type="number" label="Width" value={regionW} onChange={(e) => setRegionW(e.target.value)} />
            <Input id="rh" type="number" label="Height" value={regionH} onChange={(e) => setRegionH(e.target.value)} />
          </div>
          <Button type="submit">Generate Public Redacted Copy</Button>
          {redactedFileId && (
            <p className="text-xs text-[var(--color-forest)]">
              Created public file: <code>{redactedFileId}</code>
            </p>
          )}
        </form>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Active section: <strong>{tab}</strong>. Use the admin API endpoints to moderate reports, approve claims, verify collection OTPs, and confirm physical handovers.
        </p>
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
