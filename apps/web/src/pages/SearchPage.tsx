import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Search as SearchIcon, Tag, X } from 'lucide-react';
import {
  MONTH_THEMES,
  type DayTagDto,
  type SearchResponse,
  type SectionType,
} from '@jour/shared';
import { apiRequest } from '../services/api.js';
import { useEditorialReveal } from '../lib/motion.js';
import { pickDayCategoryVisual } from '../styles/category-theme.js';

const CATEGORIES: Array<{ value: '' | SectionType; label: string }> = [
  { value: '', label: 'All categories' },
  { value: 'learning', label: 'Learning' },
  { value: 'work', label: 'Work & Projects' },
  { value: 'memories', label: 'Memories' },
  { value: 'media', label: 'Photos & Videos' },
  { value: 'journal', label: 'Personal Journal' },
  { value: 'custom', label: 'Custom Sections' },
];

export function SearchPage() {
  const [q, setQ] = useState('');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [category, setCategory] = useState<'' | SectionType>('');
  const [selectedTag, setSelectedTag] = useState('');
  const [tags, setTags] = useState<DayTagDto[]>([]);
  const [results, setResults] = useState<SearchResponse>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEditorialReveal(pageRef, []);

  const hasFilters = Boolean(q.trim() || year.trim() || month || category || selectedTag);

  function clearFilters() {
    setQ('');
    setYear('');
    setMonth('');
    setCategory('');
    setSelectedTag('');
  }

  useEffect(() => {
    apiRequest<DayTagDto[]>('/api/tags')
      .then(setTags)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (year.trim()) params.set('year', year.trim());
      if (month) params.set('month', month);
      if (category) params.set('category', category);
      if (selectedTag) params.set('tag', selectedTag);

      apiRequest<SearchResponse>(`/api/search?${params.toString()}`)
        .then(setResults)
        .finally(() => setLoading(false));
    }, 250);

    return () => clearTimeout(timer);
  }, [q, year, month, category, selectedTag]);

  return (
    <div ref={pageRef} className="mx-auto max-w-4xl space-y-6">
      <div data-motion="reveal">
        <p className="font-tile text-[11px] font-bold uppercase tracking-[0.22em] text-[#A39E93]">
          Archive Search
        </p>
        <h1 className="mt-1 font-editorial text-4xl sm:text-6xl text-[#FFF3D9]">
          Search your life archive
        </h1>
      </div>

      <div className="rounded-3xl border border-[#222222] bg-[#141414] p-5 space-y-4">
        <div className="relative">
          <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39E93]" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search journal entries"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search journal notes, learning, projects, or memories…"
            className="w-full rounded-2xl border border-[#2A2A2A] bg-[#080808] py-2.5 pl-10 pr-4 text-sm text-[#FFF3D9] placeholder:text-[#6E6A61] outline-none focus:border-[#FFF3D9]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <input
            type="number"
            aria-label="Filter by year"
            min={1900}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Year (e.g. 2026)"
            className="rounded-xl border border-[#2A2A2A] bg-[#080808] px-3 py-2 text-xs text-[#FFF3D9] placeholder:text-[#6E6A61] outline-none focus:border-[#FFF3D9]"
          />

          <select
            aria-label="Filter by month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-[#2A2A2A] bg-[#080808] px-3 py-2 text-xs text-[#FFF3D9] outline-none focus:border-[#FFF3D9]"
          >
            <option value="">All months</option>
            {MONTH_THEMES.map((m) => (
              <option key={m.month} value={String(m.month)}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as '' | SectionType)}
            className="rounded-xl border border-[#2A2A2A] bg-[#080808] px-3 py-2 text-xs text-[#FFF3D9] outline-none focus:border-[#FFF3D9]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.label} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by tag"
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="rounded-xl border border-[#2A2A2A] bg-[#080808] px-3 py-2 text-xs text-[#FFF3D9] outline-none focus:border-[#FFF3D9]"
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.name}>
                #{t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-tile text-xs font-bold uppercase tracking-wider text-[#A39E93]">
            {loading ? 'Searching…' : `${results.total} ${results.total === 1 ? 'entry' : 'entries'} found`}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-full border border-[#2A2A2A] bg-[#141414] px-3 py-1 font-tile text-[10px] font-bold uppercase tracking-wider text-[#FFF3D9] hover:border-[#FFF3D9] cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          )}
        </div>

        {!loading && results.items.length === 0 ? (
          <div className="rounded-3xl border border-[#222222] bg-[#141414] p-10 text-center text-sm text-[#A39E93]">
            No matching journal entries found.
          </div>
        ) : (
          results.items.map((item) => {
            const visual = pickDayCategoryVisual(item.sectionTypes);
            return (
              <Link
                key={item.date}
                to={`/day/${item.date}`}
                style={{ backgroundColor: visual ? visual.bg : '#FFF3D9' }}
                className="block rounded-2xl p-5 text-[#080808] transition-transform hover:-translate-y-0.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
                    <Calendar className="h-3.5 w-3.5" />
                    {item.date}
                  </span>
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.tags.map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded-full bg-[#080808] px-2.5 py-0.5 font-tile text-[10px] font-bold text-[#FFF3D9]"
                        >
                          <Tag className="h-2.5 w-2.5" />
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <h2 className="mt-2 font-editorial text-3xl text-[#080808]">
                  {item.title || 'Untitled day'}
                </h2>
                {item.snippet && (
                  <p className="mt-1 line-clamp-2 text-sm text-[#080808]">{item.snippet}</p>
                )}
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
