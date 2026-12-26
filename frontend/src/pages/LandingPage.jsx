import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Lenis from 'lenis';
import { Shield, Lock, Building2, ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { apiRequest } from '../services/api';
import { t } from '../i18n';

const STEPS = [
  { num: '01', title: 'Report Lost or Found', desc: 'Submit item details with your verified college email. Private identifying details stay hidden.' },
  { num: '02', title: 'Deposit at Central Office', desc: 'Found items are deposited at the authorised college office—finders and claimants never meet.' },
  { num: '03', title: 'Private Verification', desc: 'Claimants answer ownership questions in a private thread moderated by the Super Admin.' },
  { num: '04', title: 'OTP & Physical Handover', desc: 'Approved claimants receive a collection OTP and sign off at the office to complete the return.' },
];

export function LandingPage() {
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({ duration: 1.0, smoothWheel: true });
    let rafId;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const [recentItems, setRecentItems] = useState([]);

  useEffect(() => {
    apiRequest('/reports?limit=5')
      .then((res) => setRecentItems(res.data || []))
      .catch(() => setRecentItems([]));
  }, []);

  return (
    <div className="space-y-20">
      {/* Asymmetric Editorial Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="grid gap-8 border-b border-[var(--color-stone)] pb-14 pt-4 md:grid-cols-12 md:items-end"
      >
        <div className="md:col-span-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-forest)]">
            Central Campus Lost &amp; Found
          </p>
          <h1 className="mt-3 text-[clamp(2rem,4vw,3.25rem)] font-semibold tracking-tight">
            {t('landing.heroTitle')}
          </h1>
          <p className="mt-4 max-w-[65ch] text-base text-[var(--color-muted)]">
            {t('landing.heroSubtitle')}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/report?kind=lost">
              <Button variant="primary">{t('landing.ctaLost')}</Button>
            </Link>
            <Link to="/report?kind=found">
              <Button variant="secondary">{t('landing.ctaFound')}</Button>
            </Link>
          </div>
        </div>
        <div className="rounded-[4px] border border-[var(--color-stone)] bg-[var(--color-sage)]/50 p-5 md:col-span-4">
          <Building2 className="h-6 w-6 text-[var(--color-forest)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold">Single Authorised Office</p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            All found belongings are held securely at the campus office until ownership is verified.
          </p>
        </div>
      </motion.section>

      {/* Recently Reported Items */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{t('landing.recentTitle')}</h2>
          <Link to="/listings" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-forest)] hover:underline">
            <span>View all</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {recentItems.length === 0 ? (
          <EmptyState
            title="No published items yet"
            description="Once reports are approved by the campus office, they will appear here."
          />
        ) : (
          <div className="divide-y divide-[var(--color-stone)] border-y border-[var(--color-stone)] bg-[var(--color-paper)]">
            {recentItems.map((item) => (
              <Link
                key={item._id}
                to={`/items/${encodeURIComponent(item._id)}`}
                className="flex flex-col justify-between gap-3 px-4 py-4 transition-colors hover:bg-[var(--color-sage)]/30 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.kind} />
                    <span className="font-medium text-[var(--color-charcoal)]">{item.itemName}</span>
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
      </section>

      {/* How ClaimPoint Works */}
      <section className="space-y-6">
        <h2 className="text-2xl font-semibold">{t('landing.howTitle')}</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.num} className="border-t-2 border-[var(--color-forest)] pt-4">
              <span className="tabular-nums text-xs font-semibold text-[var(--color-forest)]">{s.num}</span>
              <h3 className="mt-2 text-base font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-[var(--color-muted)]">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & Verification */}
      <section className="grid gap-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6 sm:grid-cols-2">
        <div className="flex gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-forest)]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold">Private Details Stay Hidden</h3>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Serial numbers, ID details, and reporter identities are never shown publicly.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-forest)]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold">Super Admin Verification</h3>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Every report, claim, and physical handover is verified by the college office.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
