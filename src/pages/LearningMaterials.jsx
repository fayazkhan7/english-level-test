import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Search,
  Settings2,
  Video,
} from 'lucide-react';
import { LevelBadge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import {
  MATERIAL_LEVELS,
  loadMaterialsIndex,
  resolveMaterialHref,
} from '../services/materialsService.js';

const TYPE_FILTERS = [
  { value: 'all', label: 'All types' },
  { value: 'pdf', label: 'PDF' },
  { value: 'video', label: 'Video' },
];

function MaterialCard({ item }) {
  const isPdf = item.type === 'pdf';
  const href = resolveMaterialHref(item);
  return (
    <article className={`material-card material-card--${item.type}`}>
      <div className="material-card__head">
        <span className="material-card__type">
          {isPdf ? <FileText size={16} aria-hidden="true" /> : <Video size={17} aria-hidden="true" />}
          {isPdf ? 'PDF' : 'YouTube'}
        </span>
        <LevelBadge level={item.level} size="sm" />
      </div>
      <h2 className="material-card__title">{item.title}</h2>
      <p className="material-card__description">{item.description}</p>
      <div className="material-card__foot">
        {isPdf && item.fileName ? (
          <span className="material-card__meta" title={item.fileName}>{item.fileName}</span>
        ) : (
          <span className="material-card__meta">External video</span>
        )}
        <a
          className="material-card__link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {isPdf ? 'Open PDF' : 'Watch on YouTube'}
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export default function LearningMaterials() {
  const [status, setStatus] = useState('loading');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');

  const load = useCallback(async ({ cancelled = () => false } = {}) => {
    setStatus('loading');
    setError('');
    try {
      const index = await loadMaterialsIndex();
      if (cancelled()) return;
      setItems(index.items);
      setStatus('ready');
    } catch (loadError) {
      if (cancelled()) return;
      setError(loadError?.message || 'Learning materials could not be loaded.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    let active = true;
    load({ cancelled: () => !active });
    return () => {
      active = false;
    };
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (!needle) return true;
      return `${item.title} ${item.description}`.toLowerCase().includes(needle);
    });
  }, [items, query, typeFilter, levelFilter]);

  const hasFilters = Boolean(query.trim()) || typeFilter !== 'all' || levelFilter !== 'all';
  const clearFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setLevelFilter('all');
  };

  return (
    <div className="page materials-page">
      <PageIntro
        eyebrow="Study library"
        title="Learning Materials"
        description="Curated PDF guides and YouTube lessons grouped by CEFR level. Search by topic or filter to the level you are working on."
        actions={(
          <Button to="/admin" variant="secondary" size="sm">
            <Settings2 size={16} aria-hidden="true" />
            Manage materials
          </Button>
        )}
      />

      <div className="container page-sections materials-layout">
        <Card className="materials-controls">
          <div className="materials-filters">
            <div className="materials-field materials-field--search">
              <label htmlFor="materials-search">Search materials</label>
              <div className="materials-search">
                <Search size={17} aria-hidden="true" className="materials-search__icon" />
                <input
                  id="materials-search"
                  type="search"
                  value={query}
                  placeholder="Search by title or description"
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            </div>

            <div className="materials-field">
              <label htmlFor="materials-type">Type</label>
              <select
                id="materials-type"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                {TYPE_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div className="materials-field">
              <label htmlFor="materials-level">CEFR level</label>
              <select
                id="materials-level"
                value={levelFilter}
                onChange={(event) => setLevelFilter(event.target.value)}
              >
                <option value="all">All levels</option>
                {MATERIAL_LEVELS.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="materials-summary">
            <p aria-live="polite">
              {status === 'ready'
                ? `Showing ${filtered.length} of ${items.length} material${items.length === 1 ? '' : 's'}`
                : 'Loading the study library'}
            </p>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>
            ) : null}
          </div>
        </Card>

        {status === 'loading' ? (
          <LoadingState
            title="Loading learning materials"
            description="Fetching the latest published library."
            rows={4}
          />
        ) : null}

        {status === 'error' ? (
          <ErrorState
            title="Learning materials are unavailable"
            description={error}
            onRetry={() => load()}
            headingLevel={2}
          />
        ) : null}

        {status === 'ready' && items.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            headingLevel={2}
            title="No learning materials yet"
            description="Check back soon. New PDF guides and video lessons will appear here once they are published."
            action={(
              <Button to="/admin" variant="secondary">
                <Settings2 size={16} aria-hidden="true" />
                Open admin publishing
              </Button>
            )}
          />
        ) : null}

        {status === 'ready' && items.length > 0 && filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            headingLevel={2}
            title="No materials match these filters"
            description="Try a different search, level, or type."
            action={<Button variant="secondary" onClick={clearFilters}>Clear all filters</Button>}
          />
        ) : null}

        {status === 'ready' && filtered.length > 0 ? (
          <div className="materials-grid">
            {filtered.map((item) => <MaterialCard key={item.id} item={item} />)}
          </div>
        ) : null}

        <p className="materials-footnote">
          Looking for tailored suggestions? See your <Link to="/recommendations">learning recommendations</Link> or the{' '}
          <Link to="/cefr">CEFR Guide</Link>.
        </p>
      </div>
    </div>
  );
}
