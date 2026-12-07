import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  Languages,
  MapPin,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  AssistantDraftSearch,
  FoundItem,
  ItemCategory,
  SearchLanguage,
  SemanticMatchItem,
  SemanticMatchResponse,
  SortOrder,
  VisualMatchResponse,
} from '../../shared/types';
import { ItemMedia } from './ItemMedia';

interface AiMatchWorkspaceProps {
  availableCount: number;
  language: SearchLanguage;
  onLanguageChange: (lang: SearchLanguage) => void;
  prefilledSearch: AssistantDraftSearch | null;
  onClearPrefill: () => void;
  onSelectItem: (item: FoundItem) => void;
  onBrowseInventory: () => void;
  onOpenAssistant: () => void;
}

type SearchMode = 'text' | 'visual';

const CATEGORIES: Array<ItemCategory | 'all'> = [
  'all',
  'Electronics',
  'Keys & IDs',
  'Bags & Cases',
  'Books & Notes',
  'Personal Gear',
  'Accessories',
];

const LANGUAGE_OPTIONS: Array<{ id: SearchLanguage; label: string }> = [
  { id: 'auto', label: 'Auto-Detect (En / हिं / Hinglish)' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी (Hindi)' },
  { id: 'hinglish', label: 'Hinglish' },
];

const SAMPLE_QUERIES: Array<{
  label: string;
  language: SearchLanguage;
  name: string;
  description: string;
  location: string;
}> = [
  {
    label: 'Hinglish: Black bag near library',
    language: 'hinglish',
    name: 'Black bag / laptop pouch',
    description: 'Mera black bag library ke paas kho gaya.',
    location: 'Main Library',
  },
  {
    label: 'Sony ANC headphones',
    language: 'en',
    name: 'Sony Bluetooth headphones',
    description:
      'Black over-ear wireless ANC headphones in a gray zip case with a bright orange clip on it.',
    location: 'Student Union coffee shop',
  },
  {
    label: 'Hinglish: Paani ki botal',
    language: 'hinglish',
    name: 'Neeli paani ki botal',
    description:
      'Meri dark blue insulated steel bottle gym basketball court ke paas reh gayi, uspe mountain aur bear wale stickers lage hain.',
    location: 'Rec Center basketball court',
  },
  {
    label: 'Hindi: चाबी और टैग',
    language: 'hi',
    name: 'नीले लैनयार्ड में चाबियाँ',
    description:
      'यूनिवर्सिटी के नीले रिबन वाले कीचेन में तीन सिल्वर चाबियाँ, एक छोटा पीतल का ताला चाबी और सफेद ट्रैकर टैग लगा है।',
    location: 'इंजीनियरिंग हॉल लॉबी',
  },
];

const ALLOWED_CLIENT_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_CLIENT_BYTES = 4 * 1024 * 1024;

function getScoreTier(score: number): {
  label: string;
  barColor: string;
  textColor: string;
} {
  if (score >= 80) {
    return {
      label: 'High Match',
      barColor: 'bg-emerald-600',
      textColor: 'text-emerald-700',
    };
  }
  if (score >= 55) {
    return {
      label: 'Likely Match',
      barColor: 'bg-blue-600',
      textColor: 'text-blue-700',
    };
  }
  return {
    label: 'Possible Match',
    barColor: 'bg-amber-600',
    textColor: 'text-amber-700',
  };
}

export function AiMatchWorkspace({
  availableCount,
  language,
  onLanguageChange,
  prefilledSearch,
  onClearPrefill,
  onSelectItem,
  onBrowseInventory,
  onOpenAssistant,
}: AiMatchWorkspaceProps) {
  const [searchMode, setSearchMode] = useState<SearchMode>('text');

  // Text search state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOrder>('relevance');

  // Visual search state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [visualNotes, setVisualNotes] = useState('');
  const [visualLocation, setVisualLocation] = useState('');

  // Shared results & request status
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textResult, setTextResult] = useState<SemanticMatchResponse | null>(null);
  const [visualResult, setVisualResult] = useState<VisualMatchResponse | null>(
    null,
  );

  async function runTextMatch(payload: {
    name: string;
    description: string;
    location: string;
    language: SearchLanguage;
    category: ItemCategory | 'all';
    sortBy: SortOrder;
  }) {
    setLoading(true);
    setError(null);
    setVisualResult(null);

    try {
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as
        | SemanticMatchResponse
        | { error?: string };

      if (!response.ok) {
        setError(
          'error' in data && data.error
            ? data.error
            : 'Unable to complete semantic search. Please try again.',
        );
        setTextResult(null);
        return;
      }

      setTextResult(data as SemanticMatchResponse);
    } catch {
      setError(
        'Network error reaching the CampusFind AI matching server. Please check your connection and retry.',
      );
      setTextResult(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!prefilledSearch) return;
    setSearchMode('text');
    setName(prefilledSearch.name);
    setDescription(prefilledSearch.description);
    setLocation(prefilledSearch.location);

    if (
      prefilledSearch.name.trim().length >= 2 &&
      prefilledSearch.description.trim().length >= 5
    ) {
      void runTextMatch({
        name: prefilledSearch.name.trim(),
        description: prefilledSearch.description.trim(),
        location: prefilledSearch.location.trim(),
        language,
        category,
        sortBy,
      });
    }
    onClearPrefill();
  }, [prefilledSearch, language, category, sortBy, onClearPrefill]);

  function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    let trimmedName = name.trim();
    let trimmedDesc = description.trim();

    if (trimmedName.length < 2 && trimmedDesc.length >= 8) {
      trimmedName = trimmedDesc.slice(0, 80);
    } else if (trimmedDesc.length < 5 && trimmedName.length >= 8) {
      trimmedDesc = trimmedName;
    }

    if (trimmedName.length < 2) {
      setError('Please enter the lost item name (at least 2 characters).');
      return;
    }
    if (trimmedDesc.length < 5) {
      setError(
        'Please describe your lost item in a bit more detail (at least 5 characters).',
      );
      return;
    }
    void runTextMatch({
      name: trimmedName,
      description: trimmedDesc,
      location: location.trim(),
      language,
      category,
      sortBy,
    });
  }

  function handleApplySample(sample: (typeof SAMPLE_QUERIES)[number]) {
    setSearchMode('text');
    onLanguageChange(sample.language);
    setName(sample.name);
    setDescription(sample.description);
    setLocation(sample.location);
    void runTextMatch({
      name: sample.name,
      description: sample.description,
      location: sample.location,
      language: sample.language,
      category,
      sortBy,
    });
  }

  function handleFileSelected(file: File | undefined) {
    setError(null);
    if (!file) return;

    if (!ALLOWED_CLIENT_MIME.has(file.type)) {
      setError(
        'Unsupported file format. Please upload a JPEG, PNG, or WebP photo.',
      );
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setError('Image is larger than 4 MB. Please select a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const base64Part = resultStr.split(',')[1] ?? '';
      if (!base64Part) {
        setError('Could not read the selected image file.');
        return;
      }
      setImagePreview(resultStr);
      setImageBase64(base64Part);
      setImageMime(file.type);
      setImageFileName(file.name);
      setVisualResult(null);
    };
    reader.onerror = () => {
      setError('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  }

  function clearUploadedImage() {
    setImagePreview(null);
    setImageBase64(null);
    setImageMime(null);
    setImageFileName(null);
    setVisualResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleVisualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!imageBase64 || !imageMime) {
      setError('Please upload a photo of your lost item first.');
      return;
    }

    setLoading(true);
    setError(null);
    setTextResult(null);

    try {
      const response = await fetch('/api/match-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: imageMime,
          extraNotes: visualNotes.trim(),
          location: visualLocation.trim(),
          language,
        }),
      });

      const data = (await response.json()) as
        | VisualMatchResponse
        | { error?: string };

      if (!response.ok) {
        setError(
          'error' in data && data.error
            ? data.error
            : 'Unable to analyze uploaded photo.',
        );
        setVisualResult(null);
        return;
      }

      setVisualResult(data as VisualMatchResponse);
    } catch {
      setError(
        'Network error uploading photo to CampusFind AI. Please retry.',
      );
      setVisualResult(null);
    } finally {
      setLoading(false);
    }
  }

  const activeResult = searchMode === 'visual' ? visualResult : textResult;

  return (
    <section
      id="ai-search-workspace"
      aria-label="AI Lost-Item Semantic Search"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
    >
      {/* Left Column: Search Controls */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
        {/* Search Mode + Language Toolbar */}
        <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
              role="tablist"
              aria-label="Search mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={searchMode === 'text'}
                onClick={() => {
                  setSearchMode('text');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  searchMode === 'text'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Text Search</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchMode === 'visual'}
                onClick={() => {
                  setSearchMode('visual');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  searchMode === 'visual'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Visual Photo Search</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenAssistant}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Need help describing? Ask Assistant
            </button>
          </div>

          {/* Multilingual Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="search-language"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Languages className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Language (English / हिंदी / Hinglish):</span>
            </label>
            <select
              id="search-language"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as SearchLanguage)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {searchMode === 'text' ? (
          <>
            <div className="mb-4">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Search Lost Belongings
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Type naturally in English, Hindi, or Hinglish. Gemini matches
                meaning across{' '}
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {availableCount}
                </span>{' '}
                unclaimed items.
              </p>
            </div>

            <form onSubmit={handleTextSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="lost-item-name"
                  className="block text-sm font-medium text-slate-800"
                >
                  Lost Item Name <span className="text-blue-700">*</span>
                </label>
                <input
                  id="lost-item-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Black headphones, Neeli paani ki botal, चाबी का गुच्छा"
                  maxLength={140}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="lost-item-description"
                  className="block text-sm font-medium text-slate-800"
                >
                  Description &amp; Identifying Clues{' '}
                  <span className="text-blue-700">*</span>
                </label>
                <textarea
                  id="lost-item-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Color, brand, stickers, case details, or describe in Hinglish / Hindi..."
                  maxLength={1000}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="lost-item-location"
                  className="block text-sm font-medium text-slate-800"
                >
                  Last Seen Campus Location
                </label>
                <input
                  id="lost-item-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Main Library 2nd floor, Student Union, Science Hall"
                  maxLength={160}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="match-category-filter"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Category Filter
                  </label>
                  <select
                    id="match-category-filter"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ItemCategory | 'all')
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'all' ? 'All Categories' : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="match-sort-order"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Sort Results By
                  </label>
                  <select
                    id="match-sort-order"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOrder)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="relevance">Relevance (AI Score)</option>
                    <option value="newest">Newest Found First</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  {loading ? 'Analyzing Inventory...' : 'Find Matches with AI'}
                </span>
              </button>
            </form>

            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="text-xs font-medium text-slate-500">
                Try multilingual or English sample searches:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SAMPLE_QUERIES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={loading}
                    onClick={() => handleApplySample(sample)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Visual Lost Item Search
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Upload a photo of your item (or a similar model). Gemini
                extracts color, object type, and visual clues to match against
                campus records.
              </p>
            </div>

            <form onSubmit={handleVisualSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="visual-upload-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  Item Photo (JPEG, PNG, or WebP · Max 4 MB){' '}
                  <span className="text-blue-700">*</span>
                </label>

                <input
                  ref={fileInputRef}
                  id="visual-upload-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="sr-only"
                />

                {!imagePreview ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1.5 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Upload
                      className="h-6 w-6 text-blue-700"
                      aria-hidden="true"
                    />
                    <span className="mt-2 text-sm font-semibold text-slate-800">
                      Choose a photo to upload
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      Clear daylight photos with minimal clutter work best
                    </span>
                  </button>
                ) : (
                  <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <div className="relative aspect-[16/10] w-full bg-slate-100">
                      <img
                        src={imagePreview}
                        alt="Uploaded lost item preview"
                        className="h-full w-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={clearUploadedImage}
                        aria-label="Remove uploaded image"
                        className="absolute right-2.5 top-2.5 rounded-lg border border-slate-200 bg-white/95 p-1.5 text-slate-700 shadow-xs hover:bg-white hover:text-slate-900"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-600">
                      <span className="truncate">{imageFileName}</span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                      >
                        Replace Photo
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="visual-notes"
                  className="block text-sm font-medium text-slate-800"
                >
                  Additional Clues (Optional)
                </label>
                <input
                  id="visual-notes"
                  type="text"
                  value={visualNotes}
                  onChange={(e) => setVisualNotes(e.target.value)}
                  placeholder="e.g., Has a blue sticker inside, minor dent on bottom"
                  maxLength={400}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="visual-location"
                  className="block text-sm font-medium text-slate-800"
                >
                  Last Seen Location (Optional)
                </label>
                <input
                  id="visual-location"
                  type="text"
                  value={visualLocation}
                  onChange={(e) => setVisualLocation(e.target.value)}
                  placeholder="e.g., Engineering Hall, Rec Center"
                  maxLength={160}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !imageBase64}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  {loading
                    ? 'Analyzing Photo with Gemini...'
                    : 'Match Photo Against Found Items'}
                </span>
              </button>
            </form>
          </>
        )}
      </div>

      {/* Right Column: Match & Visual Analysis Results */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-slate-900">
              {searchMode === 'visual'
                ? 'Visual Analysis & Match Results'
                : 'Semantic Match Results'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {activeResult
                ? activeResult.summary
                : 'Ranked by Gemini semantic understanding and campus location context'}
            </p>
          </div>
          {activeResult && (
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              {activeResult.matches.length} matched ·{' '}
              {activeResult.totalChecked} checked
            </span>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-900">
                  Search Could Not Be Completed
                </p>
                <p className="mt-1 text-sm text-red-800">{error}</p>
                {searchMode === 'text' &&
                  (name.trim().length >= 2 || description.trim().length >= 8) && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        const fallbackName =
                          name.trim().length >= 2
                            ? name.trim()
                            : description.trim().slice(0, 80);
                        const fallbackDesc =
                          description.trim().length >= 5
                            ? description.trim()
                            : name.trim();
                        if (fallbackName.length >= 2 && fallbackDesc.length >= 5) {
                          void runTextMatch({
                            name: fallbackName,
                            description: fallbackDesc,
                            location: location.trim(),
                            language,
                            category,
                            sortBy,
                          });
                        }
                      }}
                      className="mt-3 rounded-lg border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 disabled:opacity-60"
                    >
                      Retry Search
                    </button>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="mt-5 space-y-4" aria-busy="true" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>
                {searchMode === 'visual'
                  ? 'Inspecting image attributes and comparing against campus records...'
                  : 'Running multilingual semantic comparison...'}
              </span>
            </div>
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="h-28 w-full shrink-0 rounded-lg bg-slate-100 sm:w-36" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-3 w-1/3 rounded bg-slate-100" />
                    <div className="h-3 w-full rounded bg-slate-100" />
                    <div className="h-3 w-5/6 rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Visual Analysis Summary Box */}
        {!loading &&
          !error &&
          searchMode === 'visual' &&
          visualResult &&
          visualResult.detectedAnalysis && (
            <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                <Eye className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Detected Image Characteristics</span>
              </div>

              {!visualResult.isClearItemPhoto &&
                visualResult.imageQualityWarning && (
                  <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="font-semibold">Photo Too Unclear to Match</p>
                    <p className="mt-1 text-xs leading-relaxed">
                      {visualResult.imageQualityWarning}
                    </p>
                  </div>
                )}

              <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Object Type</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {visualResult.detectedAnalysis.objectType}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Brand / Model</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {visualResult.detectedAnalysis.brandOrModel}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Detected Colors</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {visualResult.detectedAnalysis.primaryColors.join(' · ') ||
                      'Not determined'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Distinguishing Features</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {visualResult.detectedAnalysis.distinguishingFeatures.join(
                      ' · ',
                    ) || 'None noted'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Visual Summary</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-800">
                    {visualResult.detectedAnalysis.visualSummary}
                  </dd>
                </div>
              </dl>
            </div>
          )}

        {/* Initial Empty State */}
        {!loading && !error && !activeResult && (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
              {searchMode === 'visual' ? (
                <Camera className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <h4 className="mt-4 text-base font-semibold text-slate-900">
              {searchMode === 'visual'
                ? 'Upload an item photo to scan campus matches'
                : 'Ready to scan campus found items'}
            </h4>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
              {searchMode === 'visual'
                ? 'Gemini inspects colors, brand markings, cases, and stickers in your photo and compares them with every unclaimed item.'
                : 'Search naturally in English, Hindi, or Hinglish—or ask the CampusFind AI Assistant for help describing your item.'}
            </p>
            <button
              type="button"
              onClick={onBrowseInventory}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
            >
              <span>Browse all found items directly</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Zero Matches State */}
        {!loading &&
          !error &&
          activeResult &&
          activeResult.matches.length === 0 &&
          (searchMode !== 'visual' ||
            (visualResult?.isClearItemPhoto ?? true)) && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
              <h4 className="text-base font-semibold text-slate-900">
                No close matches found yet
              </h4>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                None of the{' '}
                <span className="font-mono font-medium tabular-nums">
                  {activeResult.totalChecked}
                </span>{' '}
                unclaimed items strongly matched your query. Try adjusting
                details or browse the full campus inventory.
              </p>
              <button
                type="button"
                onClick={onBrowseInventory}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
              >
                <span>View All Found Items</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

        {/* Populated Match Cards */}
        {!loading && !error && activeResult && activeResult.matches.length > 0 && (
          <div className="mt-5 space-y-4">
            {activeResult.matches.map((match: SemanticMatchItem) => {
              const tier = getScoreTier(match.similarityScore);
              return (
                <article
                  key={match.itemId}
                  className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 sm:w-40">
                      <ItemMedia
                        imageUrl={match.item.imageUrl}
                        name={match.item.name}
                        category={match.item.category}
                        className="aspect-[4/3] w-full"
                      />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-slate-700 tabular-nums">
                              {match.item.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{match.item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {match.item.dateFound}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <CheckCircle2
                              className={`h-4 w-4 ${tier.textColor}`}
                              aria-hidden="true"
                            />
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${tier.textColor}`}
                            >
                              {match.similarityScore}% · {tier.label}
                            </span>
                          </div>
                        </div>

                        <div
                          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-full ${tier.barColor}`}
                            style={{ width: `${match.similarityScore}%` }}
                          />
                        </div>

                        <h4 className="mt-3 text-base font-bold text-slate-900">
                          {match.item.name}
                        </h4>

                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {match.explanation}
                        </p>

                        {match.matchedAttributes.length > 0 && (
                          <p className="mt-2 text-xs text-slate-500">
                            Matched traits:{' '}
                            <span className="font-medium text-slate-700">
                              {match.matchedAttributes.join(' · ')}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-blue-700"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {match.item.turnInSpot}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectItem(match.item)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap"
                        >
                          <span>Verify &amp; Claim</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
