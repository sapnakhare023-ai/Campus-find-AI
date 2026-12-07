import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { ClaimRecord, FoundItem } from '../../shared/types';
import { ItemMedia } from './ItemMedia';

interface ItemDetailModalProps {
  item: FoundItem | null;
  onClose: () => void;
  onItemUpdated: (updated: FoundItem) => void;
  onClaimsChanged: () => void;
}

export function ItemDetailModal({
  item,
  onClose,
  onItemUpdated,
  onClaimsChanged,
}: ItemDetailModalProps) {
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loadingClaims, setLoadingClaims] = useState(false);

  const [claimantName, setClaimantName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [claimantContact, setClaimantContact] = useState('');
  const [ownershipProof, setOwnershipProof] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setError(null);
    setClaimSuccess(null);
    setClaimantName('');
    setStudentId('');
    setClaimantContact('');
    setOwnershipProof('');
    let cancelled = false;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);

    async function fetchItemClaims() {
      if (!item) return;
      setLoadingClaims(true);
      try {
        const res = await fetch(
          `/api/claims?itemId=${encodeURIComponent(item.id)}`,
        );
        const data = (await res.json()) as { claims?: ClaimRecord[] };
        if (!cancelled && res.ok && Array.isArray(data.claims)) {
          setClaims(data.claims);
        }
      } catch {
        // Ignore transient claim load failure
      } finally {
        if (!cancelled) setLoadingClaims(false);
      }
    }

    void fetchItemClaims();
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item, onClose]);

  if (!item) return null;

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    setError(null);
    setClaimSuccess(null);
    setSubmittingClaim(true);

    try {
      const response = await fetch(
        `/api/items/${encodeURIComponent(item.id)}/claim`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            claimantName: claimantName.trim(),
            studentId: studentId.trim(),
            claimantContact: claimantContact.trim(),
            ownershipProof: ownershipProof.trim(),
          }),
        },
      );

      const data = (await response.json()) as {
        claim?: ClaimRecord;
        item?: FoundItem;
        error?: string;
      };

      if (!response.ok || !data.claim) {
        setError(data.error ?? 'Unable to submit claim verification.');
        return;
      }

      setClaims((prev) => [data.claim!, ...prev]);
      if (data.item) onItemUpdated(data.item);
      onClaimsChanged();
      setClaimantName('');
      setStudentId('');
      setClaimantContact('');
      setOwnershipProof('');
      setClaimSuccess(
        `Verification claim ${data.claim.id} submitted. Desk staff must approve your ownership proof before collection.`,
      );
    } catch {
      setError('Network error submitting claim verification.');
    } finally {
      setSubmittingClaim(false);
    }
  }

  async function handleResolveClaim(
    claimId: string,
    decision: 'approved' | 'rejected',
  ) {
    setResolvingId(claimId);
    setError(null);
    try {
      const response = await fetch(
        `/api/claims/${encodeURIComponent(claimId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision }),
        },
      );

      const data = (await response.json()) as {
        claim?: ClaimRecord;
        item?: FoundItem;
        error?: string;
      };

      if (!response.ok || !data.claim || !data.item) {
        setError(data.error ?? 'Failed to update claim verification.');
        return;
      }

      setClaims((prev) =>
        prev.map((c) =>
          c.id === data.claim!.id
            ? data.claim!
            : decision === 'approved' && c.verificationStatus === 'pending'
              ? { ...c, verificationStatus: 'rejected' }
              : c,
        ),
      );
      onItemUpdated(data.item);
      onClaimsChanged();
    } catch {
      setError('Network error while resolving claim.');
    } finally {
      setResolvingId(null);
    }
  }

  async function handleReopenAvailable() {
    if (!item) return;
    setError(null);
    try {
      const response = await fetch(
        `/api/items/${encodeURIComponent(item.id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'available' }),
        },
      );
      const data = (await response.json()) as {
        item?: FoundItem;
        error?: string;
      };
      if (!response.ok || !data.item) {
        setError(data.error ?? 'Unable to reopen item.');
        return;
      }
      onItemUpdated(data.item);
      onClaimsChanged();
    } catch {
      setError('Network error updating item status.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {item.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{item.category}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold ${
                item.status === 'available'
                  ? 'text-blue-700'
                  : 'text-emerald-700'
              }`}
            >
              {item.status === 'available'
                ? 'Available (Verification Required)'
                : 'Claim Verified & Reunited'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ItemMedia
          imageUrl={item.imageUrl}
          name={item.name}
          category={item.category}
          className="aspect-[16/9] w-full border-b border-slate-200"
        />

        <div className="space-y-6 p-6">
          <div>
            <h3
              id="item-detail-title"
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              {item.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {item.description}
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Found Location
                </dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {item.location}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Building2
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Pickup / Turn-In Desk
                </dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {item.turnInSpot}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Date Found
                </dt>
                <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                  {item.dateFound}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <User
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Reported By (Privacy Protected)
                </dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {item.finderName}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5 sm:col-span-2">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Desk / Protected Contact
                </dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-900">
                  {item.contactInfo}
                </dd>
              </div>
            </div>
          </dl>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          {claimSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{claimSuccess}</span>
            </div>
          )}

          {/* Claim Verification Form (only when item is available) */}
          {item.status === 'available' ? (
            <form
              onSubmit={handleSubmitClaim}
              className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-blue-700"
                  aria-hidden="true"
                />
                <h4 className="text-sm font-bold text-slate-900">
                  Submit Ownership Verification Claim
                </h4>
              </div>
              <p className="text-xs text-slate-600">
                Collection is approved only after verifying specific ownership
                details against the item.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="claim-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Your Full Name <span className="text-blue-700">*</span>
                  </label>
                  <input
                    id="claim-name"
                    type="text"
                    required
                    value={claimantName}
                    onChange={(e) => setClaimantName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    maxLength={80}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="claim-student-id"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Student / Campus ID <span className="text-blue-700">*</span>
                  </label>
                  <input
                    id="claim-student-id"
                    type="text"
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g., STU-2026-4812"
                    maxLength={40}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="claim-contact"
                  className="block text-xs font-medium text-slate-700"
                >
                  Campus Email (Protected){' '}
                  <span className="text-blue-700">*</span>
                </label>
                <input
                  id="claim-contact"
                  type="text"
                  required
                  value={claimantContact}
                  onChange={(e) => setClaimantContact(e.target.value)}
                  placeholder="e.g., asharma@campus.edu"
                  maxLength={120}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="claim-proof"
                  className="block text-xs font-medium text-slate-700"
                >
                  Ownership Proof / Hidden Details{' '}
                  <span className="text-blue-700">*</span>
                </label>
                <textarea
                  id="claim-proof"
                  rows={2}
                  required
                  value={ownershipProof}
                  onChange={(e) => setOwnershipProof(e.target.value)}
                  placeholder="Describe unique contents, lock screen, stickers, serial digits, or markings..."
                  maxLength={600}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submittingClaim}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {submittingClaim
                  ? 'Submitting Claim...'
                  : 'Request Claim Verification'}
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>Collection approved &amp; item reunited.</span>
              </div>
              <button
                type="button"
                onClick={() => void handleReopenAvailable()}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Reopen as Available
              </button>
            </div>
          )}

          {/* Claim Verification Queue for this Item */}
          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Verification Requests ({claims.length})
            </h4>

            {loadingClaims ? (
              <p className="mt-2 text-xs text-slate-500">
                Loading verification requests...
              </p>
            ) : claims.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No claim verification requests have been submitted for this item
                yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {claims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {claim.id} · {claim.claimantName} (ID{' '}
                        {claim.studentIdMasked})
                      </span>
                      <span
                        className={`font-semibold ${
                          claim.verificationStatus === 'approved'
                            ? 'text-emerald-700'
                            : claim.verificationStatus === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {claim.verificationStatus === 'approved'
                          ? 'Approved'
                          : claim.verificationStatus === 'rejected'
                            ? 'Rejected'
                            : 'Pending Review'}
                      </span>
                    </div>

                    <p className="mt-1.5 text-slate-700">
                      Proof: {claim.ownershipProof}
                    </p>

                    {claim.verificationStatus === 'pending' && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={resolvingId === claim.id}
                          onClick={() =>
                            void handleResolveClaim(claim.id, 'approved')
                          }
                          className="rounded-md bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          Approve Collection
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === claim.id}
                          onClick={() =>
                            void handleResolveClaim(claim.id, 'rejected')
                          }
                          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                        >
                          Reject Claim
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
