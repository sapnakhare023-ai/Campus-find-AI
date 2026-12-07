import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Sparkles,
} from 'lucide-react';
import type {
  CreateFoundItemInput,
  DuplicateCandidate,
  DuplicateCheckResponse,
  FoundItem,
  ItemCategory,
} from '../../shared/types';

interface ReportItemFormProps {
  onCreated: (item: FoundItem) => void;
  onInspectExisting?: (item: FoundItem) => void;
  onCancel?: () => void;
}

const CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Keys & IDs',
  'Bags & Cases',
  'Books & Notes',
  'Personal Gear',
  'Accessories',
];

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function ReportItemForm({
  onCreated,
  onInspectExisting,
  onCancel,
}: ReportItemFormProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [dateFound, setDateFound] = useState(TODAY_ISO);
  const [turnInSpot, setTurnInSpot] = useState('');
  const [finderName, setFinderName] = useState('');
  const [contactInfo, setContactInfo] = useState('');

  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successItem, setSuccessItem] = useState<FoundItem | null>(null);
  const [duplicateWarning, setDuplicateWarning] =
    useState<DuplicateCheckResponse | null>(null);
  const [duplicateCheckError, setDuplicateCheckError] = useState<string | null>(
    null,
  );

  function buildValidatedPayload(): CreateFoundItemInput | null {
    const payload: CreateFoundItemInput = {
      name: name.trim(),
      category,
      description: description.trim(),
      location: location.trim(),
      dateFound: dateFound.trim(),
      turnInSpot: turnInSpot.trim(),
      finderName: finderName.trim(),
      contactInfo: contactInfo.trim(),
    };

    if (payload.name.length < 2) {
      setError('Please enter the item name (at least 2 characters).');
      return null;
    }
    if (payload.description.length < 10) {
      setError(
        'Please provide a clear description (at least 10 characters) to help the owner verify it.',
      );
      return null;
    }
    if (payload.location.length < 2) {
      setError('Please enter the campus building or area where you found it.');
      return null;
    }
    if (payload.turnInSpot.length < 2) {
      setError('Please enter where the owner can pick up the item.');
      return null;
    }
    if (payload.finderName.length < 2 || payload.contactInfo.length < 3) {
      setError('Please enter your name and campus contact email.');
      return null;
    }

    return payload;
  }

  async function saveItemToDatabase(payload: CreateFoundItemInput) {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        item?: FoundItem;
        error?: string;
      };

      if (!response.ok || !data.item) {
        setError(data.error ?? 'Failed to save found item.');
        return;
      }

      setSuccessItem(data.item);
      setDuplicateWarning(null);
      setDuplicateCheckError(null);
      setName('');
      setDescription('');
      setLocation('');
      setTurnInSpot('');
      setFinderName('');
      setContactInfo('');
      onCreated(data.item);
    } catch {
      setError('Network error while saving item. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessItem(null);
    setDuplicateCheckError(null);

    const payload = buildValidatedPayload();
    if (!payload) return;

    // Run Gemini Smart Duplicate Detection first before saving
    setCheckingDuplicates(true);
    try {
      const dupResponse = await fetch('/api/items/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: payload.name,
          category: payload.category,
          description: payload.description,
          location: payload.location,
          dateFound: payload.dateFound,
        }),
      });

      const dupJson = (await dupResponse.json()) as
        | DuplicateCheckResponse
        | { error?: string };

      if (!dupResponse.ok) {
        setDuplicateCheckError(
          'error' in dupJson && dupJson.error
            ? dupJson.error
            : 'Duplicate verification service could not be reached.',
        );
        return;
      }

      const dupData = dupJson as DuplicateCheckResponse;
      if (dupData.hasPotentialDuplicates && dupData.duplicates.length > 0) {
        setDuplicateWarning(dupData);
        return;
      }
    } catch {
      setDuplicateCheckError(
        'Network error while checking existing records for duplicates.',
      );
      return;
    } finally {
      setCheckingDuplicates(false);
    }

    await saveItemToDatabase(payload);
  }

  async function handleForceSaveAfterReview() {
    const payload = buildValidatedPayload();
    if (!payload) return;
    setDuplicateCheckError(null);
    await saveItemToDatabase(payload);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{error}</span>
        </div>
      )}

      {successItem && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <div>
            <span className="font-semibold">
              Logged as {successItem.id}: {successItem.name}.
            </span>{' '}
            It is now live in the inventory and searchable via Gemini AI
            matching.
          </div>
        </div>
      )}

      {/* Duplicate Check Unavailable Notice */}
      {duplicateCheckError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-950">
                Duplicate Check Unavailable
              </p>
              <p className="mt-1 text-xs text-amber-900">
                {duplicateCheckError} You can still save this report if you are
                confident it is not already logged.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleForceSaveAfterReview()}
                  className="rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Item Anyway'}
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateCheckError(null)}
                  className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smart Duplicate Warning Panel */}
      {duplicateWarning && duplicateWarning.duplicates.length > 0 && (
        <div
          role="region"
          aria-label="Potential duplicate records detected"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="flex-1">
              <h3 className="text-sm font-bold text-amber-950">
                Possible Duplicate Found-Item Record Detected
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                {duplicateWarning.summary} Review the existing record(s) below
                before submitting—nothing has been merged or deleted.
              </p>

              <div className="mt-3 space-y-2.5">
                {duplicateWarning.duplicates.map((dup: DuplicateCandidate) => (
                  <div
                    key={dup.itemId}
                    className="rounded-lg border border-amber-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {dup.item.id} · {dup.similarityScore}% similarity
                      </span>
                      <span className="text-slate-500">
                        {dup.item.status === 'available'
                          ? 'Unclaimed'
                          : 'Already Reunited'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {dup.item.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{dup.reason}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Found at: {dup.item.location}</span>
                      {onInspectExisting && (
                        <button
                          type="button"
                          onClick={() => onInspectExisting(dup.item)}
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Review Existing Record</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleForceSaveAfterReview()}
                  className="rounded-lg bg-amber-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : 'Not a Duplicate — Save New Record Anyway'}
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateWarning(null)}
                  className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Edit Form
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="found-name"
            className="block text-sm font-medium text-slate-800"
          >
            Item Name <span className="text-blue-700">*</span>
          </label>
          <input
            id="found-name"
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            placeholder="e.g., Silver Apple AirPods Pro Case"
            maxLength={120}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="found-category"
            className="block text-sm font-medium text-slate-800"
          >
            Category <span className="text-blue-700">*</span>
          </label>
          <select
            id="found-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as ItemCategory);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="found-description"
          className="block text-sm font-medium text-slate-800"
        >
          Detailed Description <span className="text-blue-700">*</span>
        </label>
        <textarea
          id="found-description"
          rows={3}
          required
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (duplicateWarning) setDuplicateWarning(null);
          }}
          placeholder="Color, brand, protective case, stickers, engraving, or contents..."
          maxLength={1000}
          className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="found-location"
            className="block text-sm font-medium text-slate-800"
          >
            Campus Location Found <span className="text-blue-700">*</span>
          </label>
          <input
            id="found-location"
            type="text"
            required
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            placeholder="e.g., North Quad — Outside Physics Lab"
            maxLength={160}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="found-date"
            className="block text-sm font-medium text-slate-800"
          >
            Date Found <span className="text-blue-700">*</span>
          </label>
          <input
            id="found-date"
            type="date"
            required
            value={dateFound}
            onChange={(e) => setDateFound(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="found-turnin"
          className="block text-sm font-medium text-slate-800"
        >
          Turn-In / Pickup Location <span className="text-blue-700">*</span>
        </label>
        <input
          id="found-turnin"
          type="text"
          required
          value={turnInSpot}
          onChange={(e) => setTurnInSpot(e.target.value)}
          placeholder="e.g., Student Union Information Desk, Campus Safety Office"
          maxLength={160}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="finder-name"
            className="block text-sm font-medium text-slate-800"
          >
            Finder Name <span className="text-blue-700">*</span>
          </label>
          <input
            id="finder-name"
            type="text"
            required
            value={finderName}
            onChange={(e) => setFinderName(e.target.value)}
            placeholder="Your name or desk staff"
            maxLength={80}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="finder-contact"
            className="block text-sm font-medium text-slate-800"
          >
            Campus Contact Email (Kept Protected){' '}
            <span className="text-blue-700">*</span>
          </label>
          <input
            id="finder-contact"
            type="text"
            required
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="e.g., netid@campus.edu"
            maxLength={120}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={checkingDuplicates || submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {checkingDuplicates && (
            <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>
            {checkingDuplicates
              ? 'Checking for Duplicates...'
              : submitting
                ? 'Saving Item...'
                : 'Submit Found Item'}
          </span>
        </button>
      </div>
    </form>
  );
}
