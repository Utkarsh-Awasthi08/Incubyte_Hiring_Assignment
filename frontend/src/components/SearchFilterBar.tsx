import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import React, { useState } from 'react';
import { EventSearchParams } from '../types';

interface SearchFilterBarProps {
  onSearch: (params: EventSearchParams) => void;
  onReset: () => void;
  isLoading?: boolean;
}

const initialFilters: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  onSearch,
  onReset,
  isLoading = false,
}) => {
  const [filters, setFilters] = useState<EventSearchParams>(initialFilters);
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateField = (field: keyof EventSearchParams, value: string) => {
    setValidationError(null);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      filters.startDate &&
      filters.endDate &&
      new Date(filters.startDate) > new Date(filters.endDate)
    ) {
      setValidationError('Start date cannot be after end date.');
      return;
    }

    if (
      filters.minPrice &&
      filters.maxPrice &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setValidationError('Minimum price cannot exceed maximum price.');
      return;
    }

    const hasAnyFilter = Object.values(filters).some((value) => Boolean(value?.trim()));
    if (!hasAnyFilter) {
      onReset();
      return;
    }

    onSearch(filters);
  };

  const handleReset = () => {
    setValidationError(null);
    setFilters(initialFilters);
    onReset();
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-500/15';

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
        <span>Search & Filter Events</span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-slate-600">
              Event Name
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="filter-name"
                type="text"
                value={filters.name ?? ''}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Search by event name..."
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={filters.venue ?? ''}
              onChange={(e) => updateField('venue', e.target.value)}
              placeholder="Search by venue..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category ?? ''}
              onChange={(e) => updateField('category', e.target.value)}
              className={inputClass}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category} className="capitalize">
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Min Price ($)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice ?? ''}
                onChange={(e) => updateField('minPrice', e.target.value)}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="filter-max-price"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Max Price ($)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice ?? ''}
                onChange={(e) => updateField('maxPrice', e.target.value)}
                placeholder="Any"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:w-96">
            <div>
              <label
                htmlFor="filter-start-date"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Start Date
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.startDate ?? ''}
                onChange={(e) => updateField('startDate', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="filter-end-date"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                End Date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filters.endDate ?? ''}
                onChange={(e) => updateField('endDate', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {isLoading ? 'Searching...' : 'Search'}
            </button>
          </div>
        </div>

        {validationError && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {validationError}
          </p>
        )}
      </form>
    </section>
  );
};
