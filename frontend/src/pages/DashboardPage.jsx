import { useState } from 'react';
import { Tabs } from '../components/ui/Tabs';
import { EmptyState } from '../components/ui/EmptyState';

const DASHBOARD_TABS = [
  { id: 'lost', label: 'My Lost Reports' },
  { id: 'found', label: 'My Found Reports' },
  { id: 'claims-on-mine', label: 'Claims on My Items' },
  { id: 'my-claims', label: 'My Claims' },
  { id: 'discussions', label: 'Claim Discussions' },
  { id: 'notifications', label: 'Notifications' },
];

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState('lost');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">My Dashboard</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Track your reports, claims, discussions, and office notifications.
        </p>
      </div>

      <Tabs tabs={DASHBOARD_TABS} activeId={activeTab} onChange={setActiveTab} />

      <EmptyState
        title="No records yet"
        description="Sign in and submit a report or claim to see live status updates here (wired in Phases 3–4)."
      />
    </div>
  );
}
