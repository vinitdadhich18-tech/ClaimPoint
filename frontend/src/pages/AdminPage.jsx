import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Tabs } from '../components/ui/Tabs';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Table } from '../components/ui/Table';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast } from '../components/ui/Toast';
import { apiRequest, API_BASE_URL } from '../services/api';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'reports', label: 'All Reports' },
  { id: 'redact', label: 'Image Redaction' },
  { id: 'claims', label: 'Claims' },
  { id: 'discussions', label: 'Discussions' },
  { id: 'handover', label: 'Handover Counter' },
  { id: 'users', label: 'User Management' },
  { id: 'audit', label: 'Audit Logs' },
];

export function AdminPage() {
  const [tab, setTab] = useState('overview');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('password');
  const [authed, setAuthed] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [pendingReportAction, setPendingReportAction] = useState(null);
  const [toast, setToast] = useState(null);

  // Data states
  const [analytics, setAnalytics] = useState(null);
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Image Redaction
  const [redactReportId, setRedactReportId] = useState('');
  const [redactFileId, setRedactFileId] = useState('');
  const [regionX, setRegionX] = useState(20);
  const [regionY, setRegionY] = useState(20);
  const [regionW, setRegionW] = useState(120);
  const [regionH, setRegionH] = useState(60);
  const [redactedFileId, setRedactedFileId] = useState('');
  const [approvingPhoto, setApprovingPhoto] = useState(false);

  // Discussions
  const [discClaimId, setDiscClaimId] = useState('');
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');

  // Handover Counter
  const [handoverClaimId, setHandoverClaimId] = useState('');
  const [handoverOtp, setHandoverOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  async function loadTabData(activeTab) {
    try {
      if (activeTab === 'overview') {
        const res = await apiRequest('/admin/analytics');
        setAnalytics(res.data);
      } else if (activeTab === 'reports' || activeTab === 'redact') {
        const res = await apiRequest('/admin/reports?limit=50');
        setReports(res.data || []);
      } else if (activeTab === 'claims') {
        const res = await apiRequest('/admin/claims?limit=50');
        setClaims(res.data || []);
      } else if (activeTab === 'users') {
        const res = await apiRequest('/admin/users?limit=50');
        setUsers(res.data || []);
      } else if (activeTab === 'audit') {
        const res = await apiRequest('/admin/audit');
        setAuditLogs(res.data || []);
      }
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('/admin/auth/me')
      .then(() => {
        if (active) setAuthed(true);
      })
      .catch(() => {
        if (active) setAuthed(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authed) loadTabData(tab);
  }, [authed, tab]);

  async function handlePasswordStep(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    setToast(null);
    try {
      await apiRequest('/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStep('otp');
      setToast({ type: 'info', message: 'OTP sent. Verify your email.' });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleOtpStep(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    setToast(null);
    try {
      await apiRequest('/admin/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ code: otp }),
      });
      setAuthed(true);
      setToast({ type: 'info', message: 'Super Admin session active.' });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleReportAction(id, action, body = {}) {
    setPendingReportAction(`${id}:${action}`);
    setToast(null);
    try {
      await apiRequest(`/admin/reports/${encodeURIComponent(id)}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await loadTabData('reports');
      setToast({ type: 'info', message: `Report ${action} succeeded.` });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setPendingReportAction(null);
    }
  }

  async function handleClaimAction(id, action, body = {}) {
    try {
      await apiRequest(`/admin/claims/${encodeURIComponent(id)}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToast({ type: 'info', message: `Claim ${action} succeeded.` });
      loadTabData('claims');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handleUserModerate(id, action) {
    const reason = window.prompt(`Reason for ${action}:`);
    if (!reason) return;
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(id)}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ action, reason }),
      });
      setToast({ type: 'info', message: `User ${action} applied.` });
      loadTabData('users');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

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
      loadTabData('reports');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handleApprovePhotoNoRedaction() {
    if (!window.confirm('Confirm this photo contains no private information and approve it for public display without redaction?')) {
      return;
    }
    setApprovingPhoto(true);
    setToast(null);
    try {
      const res = await apiRequest(`/admin/reports/${encodeURIComponent(redactReportId)}/approve-photo`, {
        method: 'POST',
        body: JSON.stringify({ fileId: redactFileId, confirmed: true }),
      });
      setRedactedFileId(res.data.publicFileId);
      await loadTabData('reports');
      setToast({ type: 'info', message: 'Public photo copy approved without redaction.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setApprovingPhoto(false);
    }
  }

  async function loadMessages(e) {
    e?.preventDefault();
    if (!discClaimId) return;
    try {
      const res = await apiRequest(`/claims/${encodeURIComponent(discClaimId)}/messages`);
      setMessages(res.data || []);
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function postAdminMessage(e) {
    e.preventDefault();
    try {
      await apiRequest(`/claims/${encodeURIComponent(discClaimId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ kind: 'note', body: newMessage }),
      });
      setNewMessage('');
      loadMessages();
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handleVerifyHandoverOtp(e) {
    e.preventDefault();
    try {
      await apiRequest(`/admin/handovers/${encodeURIComponent(handoverClaimId)}/verify-otp`, {
        method: 'POST',
        body: JSON.stringify({ code: handoverOtp }),
      });
      setOtpVerified(true);
      setToast({ type: 'info', message: 'OTP verified. Now confirm physical handover.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  async function handleConfirmHandover() {
    if (!window.confirm('Confirm physical item is being handed over now?')) return;
    try {
      await apiRequest(`/admin/handovers/${encodeURIComponent(handoverClaimId)}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ acknowledged: true }),
      });
      setOtpVerified(false);
      setHandoverOtp('');
      setToast({ type: 'info', message: 'Handover confirmed. Item marked Returned.' });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    }
  }

  if (checkingSession) {
    return <Skeleton className="h-48 w-full" />;
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="space-y-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6">
          <h1 className="text-2xl font-semibold">Super Admin Sign In</h1>
          {step === 'password' ? (
            <form className="space-y-4" onSubmit={handlePasswordStep}>
              <Input
                id="admin-email"
                type="email"
                label="Admin Email"
                value={email}
                onChange={(e) => {
                  setAuthError('');
                  setEmail(e.target.value);
                }}
                required
              />
              <Input
                id="admin-pass"
                type="password"
                label="Password"
                value={password}
                onChange={(e) => {
                  setAuthError('');
                  setPassword(e.target.value);
                }}
                required
              />
              <Button type="submit" className="w-full" loading={authLoading} disabled={authLoading}>
                {authLoading ? 'Verifying credentials...' : 'Continue to OTP'}
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleOtpStep}>
              <Input
                id="admin-otp"
                label="6-Digit Admin OTP"
                value={otp}
                onChange={(e) => {
                  setAuthError('');
                  setOtp(e.target.value);
                }}
                maxLength={6}
                required
              />
              <Button type="submit" className="w-full" loading={authLoading} disabled={authLoading}>
                {authLoading ? 'Verifying OTP...' : 'Verify & Enter'}
              </Button>
            </form>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-center justify-center gap-2 rounded-[6px] border border-[var(--color-danger)]/40 bg-[#F9E6E6] px-4 py-3 text-center text-sm font-medium text-[var(--color-danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Campus Office Administration</h1>
        <a href={`${API_BASE_URL}/admin/export/reports.csv`}>
          <Button variant="secondary">Export Reports CSV</Button>
        </a>
      </div>

      <Tabs tabs={ADMIN_TABS} activeId={tab} onChange={setTab} />

      {tab === 'overview' && (
        analytics ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Total Lost', analytics.totalLost],
              ['Total Found', analytics.totalFound],
              ['Active Claims', analytics.activeClaims],
              ['Returned', analytics.returned],
              ['Unclaimed Stored', analytics.unclaimed],
            ].map(([label, val]) => (
              <div key={label} className="rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-4">
                <p className="text-xs text-[var(--color-muted)]">{label}</p>
                <p className="mt-1 tabular-nums text-2xl font-semibold">{val}</p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Loading analytics..." />
        )
      )}

      {tab === 'reports' && (
        reports.length === 0 ? (
          <EmptyState title="No reports found" />
        ) : (
          <Table
            keyField="_id"
            rows={reports}
            columns={[
              { key: 'itemName', label: 'Item' },
              { key: 'kind', label: 'Type', render: (r) => <StatusBadge status={r.kind} /> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'custody', label: 'Custody', render: (r) => <StatusBadge status={r.custody} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap gap-2">
                    {r.status === 'under_review' && (
                      <>
                        <Button
                          variant="primary"
                          loading={pendingReportAction === `${r._id}:approve`}
                          disabled={Boolean(pendingReportAction)}
                          onClick={() => handleReportAction(r._id, 'approve')}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          loading={pendingReportAction === `${r._id}:reject`}
                          disabled={Boolean(pendingReportAction)}
                          onClick={() => {
                            const reason = window.prompt('Rejection reason:');
                            if (reason) handleReportAction(r._id, 'reject', { reason });
                          }}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {r.kind === 'found' && r.status === 'published' && r.custody === 'awaiting_deposit' && (
                      <Button
                        variant="secondary"
                        loading={pendingReportAction === `${r._id}:receive`}
                        disabled={Boolean(pendingReportAction)}
                        onClick={() => {
                          const storageRef = window.prompt('Storage bin/shelf reference:');
                          if (storageRef) handleReportAction(r._id, 'receive', { storageRef });
                        }}
                      >
                        Record Receipt
                      </Button>
                    )}
                    {r.imageIds?.length > 0 && (
                      <Button
                        variant="quiet"
                        onClick={() => {
                          setRedactReportId(r._id);
                          setRedactFileId(r.imageIds[0]);
                          setRedactedFileId('');
                          setTab('redact');
                        }}
                      >
                        Redact Photo
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )
      )}

      {tab === 'redact' && (() => {
        const eligible = reports.filter((r) => r.imageIds?.length > 0);
        const selectedRep = eligible.find((r) => r._id === redactReportId);
        if (eligible.length === 0) {
          return <EmptyState title="No reports with uploaded photos" description="Reports with uploaded original images will appear here." />;
        }
        return (
          <form onSubmit={handleRedact} className="max-w-lg space-y-4 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-5">
            <h2 className="text-lg font-semibold">Redact Found-Item Photo</h2>
            <Select
              id="red-rep-select"
              label="Select Report"
              value={redactReportId}
              onChange={(e) => {
                const rep = eligible.find((r) => r._id === e.target.value);
                setRedactReportId(e.target.value);
                setRedactFileId(rep?.imageIds?.[0] || '');
                setRedactedFileId('');
              }}
              options={[
                { value: '', label: '-- Choose a report --' },
                ...eligible.map((r) => ({
                  value: r._id,
                  label: `${r.itemName} (${r.category} · ${r.status})`,
                })),
              ]}
            />
            {selectedRep?.imageIds?.length > 1 && (
              <Select
                id="red-file-select"
                label="Select Image"
                value={redactFileId}
                onChange={(e) => setRedactFileId(e.target.value)}
                options={selectedRep.imageIds.map((fid, idx) => ({
                  value: fid,
                  label: `Image ${idx + 1} (${fid})`,
                }))}
              />
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input id="rx" type="number" label="X" value={regionX} onChange={(e) => setRegionX(e.target.value)} />
              <Input id="ry" type="number" label="Y" value={regionY} onChange={(e) => setRegionY(e.target.value)} />
              <Input id="rw" type="number" label="Width" value={regionW} onChange={(e) => setRegionW(e.target.value)} />
              <Input id="rh" type="number" label="Height" value={regionH} onChange={(e) => setRegionH(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={!redactReportId || !redactFileId}>
                Generate Public Redacted Copy
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={approvingPhoto}
                disabled={!redactReportId || !redactFileId || approvingPhoto}
                onClick={handleApprovePhotoNoRedaction}
              >
                {approvingPhoto ? 'Creating Public Copy...' : 'Approve Photo Without Redaction'}
              </Button>
            </div>
            {redactedFileId && (
              <p className="text-xs text-[var(--color-forest)]">
                Created public file: <code>{redactedFileId}</code>
              </p>
            )}
          </form>
        );
      })()}

      {tab === 'claims' && (
        claims.length === 0 ? (
          <EmptyState title="No claims found" />
        ) : (
          <Table
            keyField="_id"
            rows={claims}
            columns={[
              { key: '_id', label: 'Claim ID' },
              { key: 'reportId', label: 'Report' },
              { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (c) => (
                  <div className="flex flex-wrap gap-2">
                    {['submitted', 'under_review'].includes(c.status) && (
                      <>
                        <Button variant="primary" onClick={() => handleClaimAction(c._id, 'approve', { reason: 'Verified' })}>Approve</Button>
                        <Button variant="danger" onClick={() => {
                          const reason = window.prompt('Rejection reason:');
                          if (reason) handleClaimAction(c._id, 'reject', { reason });
                        }}>Reject</Button>
                      </>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )
      )}

      {tab === 'discussions' && (
        <div className="max-w-xl space-y-4 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-5">
          <form onSubmit={loadMessages} className="flex gap-2">
            <Input id="disc-cid" placeholder="Enter Claim ID (claim:...)" value={discClaimId} onChange={(e) => setDiscClaimId(e.target.value)} />
            <Button type="submit" variant="secondary">Load Thread</Button>
          </form>
          <div className="space-y-2">
            {messages.map((m) => (
              <div key={m._id} className="rounded border border-[var(--color-stone)] p-3 text-sm">
                <span className="font-semibold">{m.authorRole}</span>: {m.body}
              </div>
            ))}
          </div>
          {discClaimId && (
            <form onSubmit={postAdminMessage} className="flex gap-2">
              <Input id="disc-msg" placeholder="Admin note..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} required />
              <Button type="submit">Send</Button>
            </form>
          )}
        </div>
      )}

      {tab === 'handover' && (
        <div className="max-w-md space-y-4 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-5">
          <h2 className="text-lg font-semibold">Two-Step Handover Counter</h2>
          <form onSubmit={handleVerifyHandoverOtp} className="space-y-3">
            <Input id="ho-cid" label="Approved Claim ID" value={handoverClaimId} onChange={(e) => setHandoverClaimId(e.target.value)} required />
            <Input id="ho-otp" label="6-Digit Collection OTP" value={handoverOtp} onChange={(e) => setHandoverOtp(e.target.value)} maxLength={6} required />
            <Button type="submit" variant="secondary">Step 1: Verify Collection OTP</Button>
          </form>
          {otpVerified && (
            <Button variant="primary" onClick={handleConfirmHandover}>
              Step 2: Confirm Physical Handover
            </Button>
          )}
        </div>
      )}

      {tab === 'users' && (
        users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <Table
            keyField="_id"
            rows={users}
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'email', label: 'Email' },
              { key: 'role', label: 'Role' },
              { key: 'accountStatus', label: 'Status', render: (u) => <StatusBadge status={u.accountStatus} /> },
              {
                key: 'actions',
                label: 'Moderate',
                render: (u) => u.role !== 'super_admin' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => handleUserModerate(u._id, 'suspend')}>Suspend</Button>
                    <Button variant="danger" onClick={() => handleUserModerate(u._id, 'block')}>Block</Button>
                    <Button variant="quiet" onClick={() => handleUserModerate(u._id, 'reinstate')}>Reinstate</Button>
                  </div>
                ),
              },
            ]}
          />
        )
      )}

      {tab === 'audit' && (
        auditLogs.length === 0 ? (
          <EmptyState title="No audit events yet" />
        ) : (
          <Table
            keyField="_id"
            rows={auditLogs}
            columns={[
              { key: 'createdAt', label: 'Time' },
              { key: 'action', label: 'Action' },
              { key: 'targetId', label: 'Target' },
              { key: 'reason', label: 'Reason' },
            ]}
          />
        )
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
