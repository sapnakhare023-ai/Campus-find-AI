import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Menu, Plus, Search, X } from 'lucide-react';
import type {
  AssistantDraftSearch,
  FoundItem,
  SearchLanguage,
} from '../shared/types';
import {
  AboutSection,
  PoweredByGeminiSection,
} from './components/AboutSection';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { AiMatchWorkspace } from './components/AiMatchWorkspace';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { InventoryBoard } from './components/InventoryBoard';
import { ItemDetailModal } from './components/ItemDetailModal';
import { ReportItemForm } from './components/ReportItemForm';

type ActiveSection =
  | 'match'
  | 'assistant'
  | 'inventory'
  | 'analytics'
  | 'report'
  | 'about';

export default function App() {
  const [items, setItems] = useState<FoundItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<ActiveSection>('match');
  const [language, setLanguage] = useState<SearchLanguage>('auto');
  const [prefilledSearch, setPrefilledSearch] =
    useState<AssistantDraftSearch | null>(null);
  const [selectedItem, setSelectedItem] = useState<FoundItem | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    setItemsError(null);
    try {
      const response = await fetch('/api/items');
      const data = (await response.json()) as {
        items?: FoundItem[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.items)) {
        setItemsError(data.error ?? 'Failed to load found items.');
        return;
      }
      setItems(data.items);
    } catch {
      setItemsError('Unable to reach CampusFind AI database.');
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (!reportModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setReportModalOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportModalOpen]);

  const stats = useMemo(() => {
    const total = items.length;
    const unclaimed = items.filter(
      (item) => item.status === 'available',
    ).length;
    const reunited = items.filter((item) => item.status === 'claimed').length;
    const pendingClaims = items.reduce(
      (acc, item) => acc + (item.pendingClaimsCount ?? 0),
      0,
    );
    return { total, unclaimed, reunited, pendingClaims };
  }, [items]);

  function handleItemCreated(newItem: FoundItem) {
    setItems((prev) => [newItem, ...prev]);
    setAnalyticsRefreshKey((k) => k + 1);
  }

  function handleItemUpdated(updated: FoundItem) {
    setItems((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setSelectedItem((current) =>
      current && current.id === updated.id ? updated : current,
    );
    setAnalyticsRefreshKey((k) => k + 1);
  }

  const handleClearPrefill = useCallback(() => {
    setPrefilledSearch(null);
  }, []);

  function focusSearchWorkspace() {
    setActiveSection('match');
    window.requestAnimationFrame(() => {
      const input = document.getElementById('lost-item-name');
      const section = document.getElementById('ai-search-workspace');
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      input?.focus();
    });
  }

  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'match', label: 'AI Search' },
    { id: 'assistant', label: 'AI Assistant' },
    { id: 'inventory', label: 'Found Inventory' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'about', label: 'How It Works' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('match')}
            className="rounded text-lg font-extrabold tracking-tight text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            CampusFind AI
          </button>

          {/* Zone 2: Primary Navigation Links */}
          <nav
            className="hidden items-center gap-6 text-sm font-medium md:flex"
            aria-label="Primary"
          >
            {navItems.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveSection(nav.id)}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === nav.id
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:inline-flex whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Report Found Item</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
              {navItems.map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(nav.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    activeSection === nav.id
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {nav.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveSection('report');
                }}
                className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                  activeSection === 'report'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Report Found Page
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setReportModalOpen(true);
                }}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Report Found Item</span>
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Dashboard Container */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* SaaS Hero & Real Database Summary */}
        <section className="mb-8 rounded-2xl border border-indigo-100 bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/60 p-6 shadow-xs sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                University Lost &amp; Found Hub
              </p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl text-balance">
                Reunite with lost campus gear using multimodal AI search
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Describe what you misplaced in English, Hindi, or Hinglish—or
                upload a photo. Google Gemini compares meaning against campus
                records with duplicate checks and verified pickup claims.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={focusSearchWorkspace}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Search Lost Item Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('report')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <span>Report Found Item</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Real Database KPI Strip */}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200/90 pt-4 shrink-0 sm:grid-cols-4 lg:grid-cols-2 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Total Found
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {stats.total}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Unclaimed
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
                  {stats.unclaimed}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Returned
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {stats.reunited}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Pending Claims
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {stats.pendingClaims}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Active Workspace Views */}
        {activeSection === 'match' && (
          <div className="space-y-10">
            <AiMatchWorkspace
              availableCount={stats.unclaimed}
              language={language}
              onLanguageChange={setLanguage}
              prefilledSearch={prefilledSearch}
              onClearPrefill={handleClearPrefill}
              onSelectItem={(item) => setSelectedItem(item)}
              onBrowseInventory={() => setActiveSection('inventory')}
              onOpenAssistant={() => setActiveSection('assistant')}
            />

            <PoweredByGeminiSection
              onOpenAbout={() => setActiveSection('about')}
            />

            <InventoryBoard
              items={items}
              loading={loadingItems}
              error={itemsError}
              onRetry={() => void loadItems()}
              onSelectItem={(item) => setSelectedItem(item)}
              onOpenReport={() => setReportModalOpen(true)}
            />
          </div>
        )}

        {activeSection === 'assistant' && (
          <AiAssistantPanel
            language={language}
            onLanguageChange={setLanguage}
            onApplyToSearch={(draft) => {
              setPrefilledSearch(draft);
              setActiveSection('match');
            }}
          />
        )}

        {activeSection === 'inventory' && (
          <InventoryBoard
            items={items}
            loading={loadingItems}
            error={itemsError}
            onRetry={() => void loadItems()}
            onSelectItem={(item) => setSelectedItem(item)}
            onOpenReport={() => setReportModalOpen(true)}
          />
        )}

        {activeSection === 'analytics' && (
          <AnalyticsDashboard
            refreshKey={analyticsRefreshKey}
            onItemStatusChanged={handleItemUpdated}
          />
        )}

        {activeSection === 'about' && (
          <AboutSection
            onStartSearch={focusSearchWorkspace}
            onOpenReport={() => setActiveSection('report')}
          />
        )}

        {activeSection === 'report' && (
          <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="mb-6 border-b border-slate-200 pb-4">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Report a Found Campus Item
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Gemini automatically checks for duplicate records before saving.
                Personal contact details remain protected.
              </p>
            </div>
            <ReportItemForm
              onCreated={handleItemCreated}
              onInspectExisting={(existing) => setSelectedItem(existing)}
            />
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-14 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            CampusFind AI · Powered by Google Gemini · University Lost &amp;
            Found Platform
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {navItems.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveSection(nav.id)}
                className="hover:text-slate-900"
              >
                {nav.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveSection('report')}
              className="hover:text-slate-900"
            >
              Report Found
            </button>
          </div>
        </div>
      </footer>

      {/* Report Found Item Modal */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2
                  id="report-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Report a Found Item
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Checked for duplicates automatically before saving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                aria-label="Close report form"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ReportItemForm
              onCreated={handleItemCreated}
              onInspectExisting={(existing) => {
                setReportModalOpen(false);
                setSelectedItem(existing);
              }}
              onCancel={() => setReportModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Item Details & Claim Verification Modal */}
      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onItemUpdated={handleItemUpdated}
        onClaimsChanged={() => {
          setAnalyticsRefreshKey((k) => k + 1);
          void loadItems();
        }}
      />
    </div>
  );
}
