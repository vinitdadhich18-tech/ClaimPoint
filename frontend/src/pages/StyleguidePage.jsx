import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { Tabs } from '../components/ui/Tabs';
import { Timeline } from '../components/ui/Timeline';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { FileUpload } from '../components/ui/FileUpload';
import { Modal } from '../components/ui/Modal';

export function StyleguidePage() {
  const [segment, setSegment] = useState('lost');
  const [tab, setTab] = useState('one');
  const [checked, setChecked] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="space-y-12">
      <div>
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Styleguide' }]} />
        <h1 className="text-3xl font-semibold">ClaimPoint Design System</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Development-only styleguide showing tokens, typography, and accessible UI components.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Buttons</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="quiet">Quiet</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" loading>Loading</Button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Form Controls</h2>
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Input id="sg-input" label="Item Name" placeholder="e.g. Black Wallet" />
          <Select
            id="sg-select"
            label="Category"
            options={[
              { value: 'electronics', label: 'Electronics' },
              { value: 'wallets', label: 'Wallets & Bags' },
            ]}
          />
        </div>
        <div className="max-w-2xl">
          <Textarea id="sg-textarea" label="Description" placeholder="Describe visible marks..." />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <SegmentedControl
            label="Report type"
            value={segment}
            onChange={setSegment}
            options={[
              { value: 'lost', label: 'Lost' },
              { value: 'found', label: 'Found' },
            ]}
          />
          <Checkbox
            id="sg-check"
            label="Confirm central office deposit"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
        </div>
        <div className="max-w-sm">
          <FileUpload label="Item Photo" />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Status Badges</h2>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="lost" />
          <StatusBadge status="found" />
          <StatusBadge status="under_review" />
          <StatusBadge status="published" />
          <StatusBadge status="awaiting_deposit" />
          <StatusBadge status="stored" />
          <StatusBadge status="approved" />
          <StatusBadge status="returned" />
          <StatusBadge status="rejected" />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Tabs, Timeline, States &amp; Modal</h2>
        <Tabs
          tabs={[
            { id: 'one', label: 'Overview' },
            { id: 'two', label: 'Timeline' },
          ]}
          activeId={tab}
          onChange={setTab}
        />
        <Timeline
          steps={[
            { title: 'Report submitted', detail: 'Awaiting Super Admin review' },
            { title: 'Deposited at office', detail: 'Stored securely for verification' },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <EmptyState title="No items found" description="Try clearing your filters." />
          <ErrorState title="Connection error" message="Unable to reach server." />
        </div>
        <Skeleton className="h-6 w-48" />
        <Button variant="secondary" onClick={() => setModalOpen(true)}>
          Open Sample Modal
        </Button>
        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Sample Dialog">
          <p className="text-sm text-[var(--color-muted)]">
            Accessible modal with Escape key support.
          </p>
        </Modal>
      </section>
    </div>
  );
}
