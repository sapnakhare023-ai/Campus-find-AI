import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import type {
  CampusAnalyticsResponse,
  ClaimRecord,
  FoundItem,
} from '../../shared/types';

interface AnalyticsDashboardProps {
  refreshKey: number;
  onItemStatusChanged: (item: FoundItem) => void;
}

export function AnalyticsDashboard({
  refreshKey,
  onItemStatusChanged,
}: AnalyticsDashboardProps) {
  const [analytics, setAnalytics] = useState<CampusAnalyticsResponse | null>(
    null,
  );
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, claimsRes] = await Promise.all([
        fetch('/api/analytics'),
        fetch('/api/claims?verificationStatus=pending'),
      ]);

      const analyticsJson = (await analyticsRes.json()) as
        | CampusAnalyticsResponse
        | { error?: string };
      const claimsJson = (await claimsRes.json()) as {
        claims?: ClaimRecord[];
        error?: string;
      };

      if (!analyticsRes.ok || !('totalFoundItems' in analyticsJson)) {
        setError(
          'error' in analyticsJson && analyticsJson.error
            ? analyticsJson.error
            : 'Unable to load recovery analytics.',
        );
        return;
      }

      setAnalytics(analyticsJson);
      setClaims(Array.isArray(claimsJson.claims) ? claimsJson.claims : []);
    } catch {
      setError('Network error loading CampusFind analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  async function handleResolveClaim(
    claimId: string,
    decision: 'approved' | 'rejected',
  ) {
    setResolvingId(claimId);
    try {
      const res = await fetch(`/api/claims/${encodeURIComponent(claimId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });

      const data = (await res.json()) as {
        claim?: ClaimRecord;
        item?: FoundItem;
        error?: string;
      };

      if (!res.ok || !data.item) {
        setError(data.error ?? 'Failed to process claim decision.');
        return;
      }

      onItemStatusChanged(data.item);
      await loadAnalytics();
    } catch {
      setError('Network error updating claim verification.');
    } finally {
      setResolvingId(null);
    }
  }

  if (loading && !analytics) {
    return (
      <section className="space-y-6" aria-busy="true">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </section>
    );
  }

  if (error && !analytics) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-6 text-center"
      >
        <p className="text-sm font-semibold text-red-900">{error}</p>
        <button
          type="button"
          onClick={() => void loadAnalytics()}
          className="mt-3 rounded-lg border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
        >
          Retry Loading Analytics
        </button>
      </div>
    );
  }

  if (!analytics) return null;

  const maxCategoryCount = Math.max(
    1,
    ...analytics.topCategories.map((c) => c.total),
  );
  const maxLocationCount = Math.max(
    1,
    ...analytics.frequentLocations.map((l) => l.count),
  );

  return (
    <section
      className="space-y-6"
      aria-label="Campus Recovery Analytics Dashboard"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Campus Recovery Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Real-time statistics computed directly from stored campus item and
            claim verification records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAnalytics()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Found Items</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {analytics.totalFoundItems}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {analytics.availableItems}
            </span>{' '}
            currently unclaimed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Returned Items
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums">
            {analytics.totalReturnedItems}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verified &amp; reunited with owners
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending Claims</p>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-700 tabular-nums">
            {analytics.pendingClaims}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Awaiting desk ownership check
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Recovery Rate</p>
          <p className="mt-2 font-mono text-3xl font-bold text-blue-700 tabular-nums">
            {analytics.recoveryRatePercent}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {analytics.approvedClaims}
            </span>{' '}
            claims verified
          </p>
        </div>
      </div>

      {/* Category & Location Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Most Common Categories */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <BarChart3 className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              Most Common Lost-Item Categories
            </h3>
          </div>

          {analytics.topCategories.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No category records logged yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {analytics.topCategories.map((cat) => {
                const widthPct = Math.round(
                  (cat.total / maxCategoryCount) * 100,
                );
                return (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {cat.category}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {cat.total} total · {cat.returned} returned
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-700"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Frequent Campus Locations */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <MapPin className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              Frequently Reported Campus Locations
            </h3>
          </div>

          {analytics.frequentLocations.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No campus location records logged yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {analytics.frequentLocations.map((loc) => {
                const widthPct = Math.round(
                  (loc.count / maxLocationCount) * 100,
                );
                return (
                  <div key={loc.location}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-medium text-slate-800">
                        {loc.location}
                      </span>
                      <span className="shrink-0 font-mono font-semibold text-slate-700 tabular-nums">
                        {loc.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Monthly Recovery Statistics Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-bold text-slate-900">
          Monthly Recovery Statistics
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Aggregated by item found date from the SQLite database
        </p>

        {analytics.monthlyStats.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No monthly statistics available yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Month</th>
                  <th className="px-4 py-2.5 text-right">Found Items</th>
                  <th className="px-4 py-2.5 text-right">Returned Items</th>
                  <th className="pl-4 py-2.5 text-right">Recovery Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.monthlyStats.map((row) => {
                  const pct =
                    row.foundCount > 0
                      ? Math.round((row.returnedCount / row.foundCount) * 100)
                      : 0;
                  return (
                    <tr key={row.month} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-mono font-medium text-slate-900 tabular-nums">
                        {row.month}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                        {row.foundCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                        {row.returnedCount}
                      </td>
                      <td className="pl-4 py-2.5 text-right font-mono font-semibold text-blue-700 tabular-nums">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Claim Verification Queue */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              Pending Claim Verifications
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {claims.length} pending
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {claims.length === 0 ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>All submitted claims have been reviewed.</span>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {claims.map((claim) => (
              <div
                key={claim.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {claim.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-blue-700 tabular-nums">
                      {claim.itemId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {claim.claimantName} (ID {claim.studentIdMasked})
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {claim.itemName}
                  </p>
                  <p className="text-xs text-slate-700">
                    Ownership proof: {claim.ownershipProof}
                  </p>
                  <p className="text-xs text-slate-500">
                    Pickup desk: {claim.turnInSpot}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={resolvingId === claim.id}
                    onClick={() =>
                      void handleResolveClaim(claim.id, 'approved')
                    }
                    className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    Approve Collection
                  </button>
                  <button
                    type="button"
                    disabled={resolvingId === claim.id}
                    onClick={() =>
                      void handleResolveClaim(claim.id, 'rejected')
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
