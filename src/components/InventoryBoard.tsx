import { useMemo, useState } from 'react';
import { Calendar, MapPin, Plus, Search } from 'lucide-react';
import type {
  FoundItem,
  ItemCategory,
  ItemStatus,
  SortOrder,
} from '../../shared/types';
import { ItemMedia } from './ItemMedia';

interface InventoryBoardProps {
  items: FoundItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectItem: (item: FoundItem) => void;
  onOpenReport: () => void;
}

const CATEGORIES: Array<ItemCategory | 'all'> = [
  'all',
  'Electronics',
  'Keys & IDs',
  'Bags & Cases',
  'Books & Notes',
  'Personal Gear',
  'Accessories',
];

function computeKeywordRelevance(item: FoundItem, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const tokens = q.split(/\s+/).filter(Boolean);
  let score = 0;
  const nameLower = item.name.toLowerCase();
  const descLower = item.description.toLowerCase();
  const locLower = item.location.toLowerCase();

  if (nameLower.includes(q)) score += 10;
  if (descLower.includes(q)) score += 6;
  if (locLower.includes(q)) score += 4;

  for (const token of tokens) {
    if (nameLower.includes(token)) score += 4;
    if (descLower.includes(token)) score += 2;
    if (locLower.includes(token)) score += 2;
  }
  return score;
}

export function InventoryBoard({
  items,
  loading,
  error,
  onRetry,
  onSelectItem,
  onOpenReport,
}: InventoryBoardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ItemCategory | 'all'>(
    'all',
  );
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<ItemStatus | 'all'>(
    'available',
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const locationOptions = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.location))).sort();
    return unique;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedLocation !== 'all' && item.location !== selectedLocation) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });

    if (sortOrder === 'relevance' && q.length > 0) {
      return [...list].sort(
        (a, b) =>
          computeKeywordRelevance(b, q) - computeKeywordRelevance(a, q),
      );
    }

    return [...list].sort((a, b) => {
      const dateDiff = b.dateFound.localeCompare(a.dateFound);
      if (dateDiff !== 0) return dateDiff;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [
    items,
    searchTerm,
    selectedCategory,
    selectedLocation,
    statusFilter,
    sortOrder,
  ]);

  return (
    <section className="space-y-5" aria-label="Campus Found Inventory">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-end">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Campus Found Inventory
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Browse items turned in across campus buildings. Personal contact
            emails are masked for privacy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Filter by item status"
          >
            {(['available', 'claimed', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'available'
                  ? 'Unclaimed'
                  : status === 'claimed'
                    ? 'Reunited'
                    : 'All Items'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Found Item</span>
          </button>
        </div>
      </div>

      {/* Search, Location, and Sort Toolbar */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => {
              const val = e.target.value;
              setSearchTerm(val);
              if (val.trim().length > 0 && sortOrder === 'newest') {
                setSortOrder('relevance');
              }
            }}
            placeholder="Filter by keyword, item, or ID..."
            aria-label="Filter found items by keyword"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="md:col-span-4">
          <label htmlFor="inventory-location-filter" className="sr-only">
            Filter by campus location
          </label>
          <select
            id="inventory-location-filter"
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="all">All Campus Locations</option>
            {locationOptions.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="inventory-sort-order" className="sr-only">
            Sort inventory items
          </label>
          <select
            id="inventory-sort-order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="relevance">Sort: Relevance</option>
          </select>
        </div>
      </div>

      {/* Category Buttons */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Filter by category"
      >
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === category
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {category === 'all' ? 'All Categories' : category}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="aspect-[4/3] w-full bg-slate-100" />
              <div className="space-y-3 p-4">
                <div className="h-3 w-1/2 rounded bg-slate-100" />
                <div className="h-4 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-full rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center"
        >
          <p className="text-sm font-semibold text-red-900">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Reload Inventory
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredItems.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h3 className="text-base font-semibold text-slate-900">
            No found items match these filters
          </h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Try clearing your search, category, or location filter, or report a
            newly found belonging.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {(searchTerm ||
              selectedCategory !== 'all' ||
              selectedLocation !== 'all' ||
              statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('all');
                  setSelectedLocation('all');
                  setStatusFilter('all');
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReport}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Report Found Item
            </button>
          </div>
        </div>
      )}

      {/* Item Cards Grid */}
      {!loading && !error && filteredItems.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-blue-300"
            >
              <button
                type="button"
                onClick={() => onSelectItem(item)}
                className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
              >
                <ItemMedia
                  imageUrl={item.imageUrl}
                  name={item.name}
                  category={item.category}
                  className="aspect-[4/3] w-full border-b border-slate-200"
                />
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {item.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.category}</span>
                    </div>
                    <span
                      className={`shrink-0 font-medium ${
                        item.status === 'available'
                          ? 'text-blue-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {item.status === 'available' ? 'Unclaimed' : 'Reunited'}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-bold leading-snug text-slate-900">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="text-left hover:text-blue-700 focus-visible:outline-none focus-visible:underline"
                    >
                      {item.name}
                    </button>
                  </h3>

                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0 text-blue-700"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.location}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span className="font-mono tabular-nums">
                        {item.dateFound}
                      </span>
                      {(item.pendingClaimsCount ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-700">
                            {item.pendingClaimsCount} pending claim
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      Verify / Details
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
