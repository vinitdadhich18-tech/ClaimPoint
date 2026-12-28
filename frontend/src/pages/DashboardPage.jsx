import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tabs } from '../components/ui/Tabs';
import { Table } from '../components/ui/Table';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { apiRequest } from '../services/api';

const DASHBOARD_TABS = [
  { id: 'lost', label: 'My Lost Reports' },
  { id: 'found', label: 'My Found Reports' },
  { id: 'my-claims', label: 'My Claims' },
];

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState('lost');
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [repRes, claimRes] = await Promise.all([
        apiRequest('/reports/mine'),
        apiRequest('/claims/mine'),
      ]);
      setReports(repRes.data || []);
      setClaims(claimRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const lostReports = reports.filter((r) => r.kind === 'lost');
  const foundReports = reports.filter((r) => r.kind === 'found');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">My Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Track your reports, claims, and office status updates.
          </p>
        </div>
        <Button variant="secondary" onClick={loadDashboard} disabled={loading}>
          Refresh
        </Button>
      </div>

      <Tabs tabs={DASHBOARD_TABS} activeId={activeTab} onChange={setActiveTab} />

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState title="Unable to load dashboard" message={error} onRetry={loadDashboard} />
      ) : activeTab === 'lost' ? (
        lostReports.length === 0 ? (
          <EmptyState title="No lost reports yet" description="Submit a lost item report to track it here." />
        ) : (
          <Table
            keyField="_id"
            rows={lostReports}
            columns={[
              {
                key: 'itemName',
                label: 'Item',
                render: (r) => (
                  <Link to={`/items/${encodeURIComponent(r._id)}`} className="font-medium text-[var(--color-forest)] hover:underline">
                    {r.itemName}
                  </Link>
                ),
              },
              { key: 'category', label: 'Category' },
              { key: 'eventDate', label: 'Date' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        )
      ) : activeTab === 'found' ? (
        foundReports.length === 0 ? (
          <EmptyState title="No found reports yet" description="Report a found item to track its office deposit." />
        ) : (
          <Table
            keyField="_id"
            rows={foundReports}
            columns={[
              {
                key: 'itemName',
                label: 'Item',
                render: (r) => (
                  <Link to={`/items/${encodeURIComponent(r._id)}`} className="font-medium text-[var(--color-forest)] hover:underline">
                    {r.itemName}
                  </Link>
                ),
              },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'custody', label: 'Custody', render: (r) => <StatusBadge status={r.custody} /> },
              { key: 'eventDate', label: 'Date' },
            ]}
          />
        )
      ) : claims.length === 0 ? (
        <EmptyState title="No claims submitted yet" description="Browse stored found items to submit an ownership claim." />
      ) : (
        <Table
          keyField="_id"
          rows={claims}
          columns={[
            {
              key: 'reportId',
              label: 'Item',
              render: (c) => (
                <Link to={`/items/${encodeURIComponent(c.reportId)}`} className="font-medium text-[var(--color-forest)] hover:underline">
                  View Item
                </Link>
              ),
            },
            { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
            { key: 'createdAt', label: 'Submitted' },
          ]}
        />
      )}
    </div>
  );
}
