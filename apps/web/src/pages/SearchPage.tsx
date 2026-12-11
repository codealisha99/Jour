import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Search as SearchIcon, Tag } from 'lucide-react';
import {
  MONTH_THEMES,
  type DayTagDto,
  type SearchResponse,
  type SectionType,
} from '@jour/shared';
import { apiRequest } from '../services/api.js';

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
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#78716C]">
          Archive Search
        </p>
        <h1 className="mt-1 font-editorial text-4xl sm:text-5xl text-[#1C1917]">
          Search your life archive
        </h1>
      </div>

      <div className="rounded-3xl border border-[#E7E0D6] bg-white p-5 space-y-4 shadow-xs">
        <div className="relative">
          <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search journal notes, learning, projects, or memories…"
            className="w-full rounded-2xl border border-[#D6CFC4] bg-[#FAF7F2] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#1C1917] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <input
            type="number"
            min={1900}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Year (e.g. 2026)"
            className="rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#1C1917] focus:bg-white"
          />

          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#1C1917] focus:bg-white"
          >
            <option value="">All months</option>
            {MONTH_THEMES.map((m) => (
              <option key={m.month} value={String(m.month)}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as '' | SectionType)}
            className="rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#1C1917] focus:bg-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c.label} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#1C1917] focus:bg-white"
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
        <p className="text-xs font-medium uppercase tracking-wider text-[#78716C]">
          {loading ? 'Searching…' : `${results.total} ${results.total === 1 ? 'entry' : 'entries'} found`}
        </p>

        {!loading && results.items.length === 0 ? (
          <div className="rounded-3xl border border-[#E7E0D6] bg-white p-10 text-center text-sm text-[#78716C]">
            No matching journal entries found.
          </div>
        ) : (
          results.items.map((item) => (
            <Link
              key={item.date}
              to={`/day/${item.date}`}
              className="block rounded-2xl border border-[#E7E0D6] bg-white p-5 transition-colors hover:bg-[#FAF7F2]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  <Calendar className="h-3.5 w-3.5" />
                  {item.date}
                </span>
                {item.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.tags.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-medium text-[#44403C]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <h2 className="mt-2 font-editorial text-2xl text-[#1C1917]">
                {item.title || 'Untitled day'}
              </h2>
              {item.snippet && (
                <p className="mt-1 line-clamp-2 text-sm text-[#57534E]">{item.snippet}</p>
              )}
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
