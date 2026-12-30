import { useMemo, useState } from 'react';
import { ArrowRight, Check, GitCompareArrows, History, ListChecks, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { IconButton } from '../components/ui/IconButton.jsx';
import { Badge, LevelBadge } from '../components/ui/Badge.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { EmptyState, InlineNotice } from '../components/ui/States.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import {
  clearHistory,
  deleteHistoryEntry,
  loadHistory,
} from '../services/storageService.js';
import { formatDate, formatDateTime, formatDuration } from '../utils/format.js';

function ieltsRange(entry) {
  if (entry?.ielts?.available && entry.ielts.range) {
    return `${entry.ielts.range.min.toFixed(1)}–${entry.ielts.range.max.toFixed(1)}`;
  }
  return 'Not estimated';
}

function CompareTable({ entries }) {
  const [a, b] = entries;
  const rows = [
    {
      label: 'CEFR estimate',
      render: (entry) => <LevelBadge level={entry.estimatedLevel} showName />,
    },
    {
      label: 'Accuracy (correct ÷ answered)',
      render: (entry) => `${Number(entry.percentage ?? 0).toFixed(1)}%`,
    },
    {
      label: 'IELTS indicative range',
      render: (entry) => ieltsRange(entry),
    },
    {
      label: 'Correct / incorrect / unanswered',
      render: (entry) => `${entry.correct ?? 0} / ${entry.incorrect ?? 0} / ${entry.unanswered ?? 0}`,
    },
    {
      label: 'Confidence',
      render: (entry) => `${entry.cefrConfidence ?? 'moderate'}${entry.cefrBorderline ? ' · borderline' : ''}`,
    },
    {
      label: 'Recommended next level',
      render: (entry) => entry.cefrRecommendedLevel ?? entry.cefrNextLevel ?? entry.estimatedLevel,
    },
    {
      label: 'Duration',
      render: (entry) => formatDuration(entry.durationSeconds),
    },
  ];

  return (
    <div className="compare-wrap">
      <div className="table-wrap">
        <table className="data-table compare-table">
          <caption className="sr-only">Side-by-side comparison of two attempts</caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Attempt A · {formatDate(a.submittedAt)}</th>
              <th scope="col">Attempt B · {formatDate(b.submittedAt)}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.render(a)}</td>
                <td>{row.render(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="compare-levels" aria-label="Accuracy by CEFR level comparison">
        {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => {
          const aLevel = a.levelAccuracy?.find((entry) => entry.level === level);
          const bLevel = b.levelAccuracy?.find((entry) => entry.level === level);
          return (
            <div className="compare-level-row" key={level}>
              <LevelBadge level={level} />
              <div>
                <span>{Math.round((aLevel?.accuracy ?? 0) * 100)}%</span>
                <ProgressBar value={(aLevel?.accuracy ?? 0) * 100} srLabel={`Attempt A ${level} accuracy`} />
              </div>
              <div>
                <span>{Math.round((bLevel?.accuracy ?? 0) * 100)}%</span>
                <ProgressBar value={(bLevel?.accuracy ?? 0) * 100} srLabel={`Attempt B ${level} accuracy`} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyResults() {
  const [history, setHistory] = useState(() => loadHistory());
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [clearOpen, setClearOpen] = useState(false);

  const selectedEntries = useMemo(
    () => history.filter((entry) => selectedIds.includes(entry.id)),
    [history, selectedIds],
  );

  const toggleCompare = (id) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 2) return [current[1], id];
      return [...current, id];
    });
  };

  const confirmDelete = () => {
    if (!deletingId) return;
    deleteHistoryEntry(deletingId);
    setHistory((current) => current.filter((entry) => entry.id !== deletingId));
    setSelectedIds((current) => current.filter((id) => id !== deletingId));
    setDeletingId(null);
  };

  const confirmClear = () => {
    clearHistory();
    setHistory([]);
    setSelectedIds([]);
    setClearOpen(false);
  };

  return (
    <div className="page">
      <PageIntro
        eyebrow="My Results"
        title="Saved attempts and progress"
        description="Every completed test is stored locally on this device. Select two attempts to compare them, open one for full evidence, or delete records you no longer need."
        aside={
          <div className="results-count-card">
            <History size={20} aria-hidden="true" />
            <strong>{history.length}</strong>
            <span>saved attempt{history.length === 1 ? '' : 's'}</span>
          </div>
        }
      />

      <div className="container page-sections">
        {history.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No saved results yet"
            description="Complete a 50-question Lingua assessment and your result will appear here for review and comparison."
            action={<Button to="/test">Start English Test <ArrowRight size={17} aria-hidden="true" /></Button>}
          />
        ) : (
          <>
            <div className="results-toolbar">
              <div>
                <h2>Attempt history</h2>
                <p>Choose up to two attempts to compare side by side.</p>
              </div>
              <div className="button-row">
                {selectedIds.length > 0 ? (
                  <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                    Clear selection ({selectedEntries.length}/2)
                  </Button>
                ) : null}
                <Badge tone={selectedIds.length === 2 ? 'info' : 'soft'}>
                  <GitCompareArrows size={14} aria-hidden="true" />
                  {selectedIds.length === 2 ? 'Ready to compare' : `Select 2 to compare (${selectedIds.length}/2)`}
                </Badge>
              </div>
            </div>

            {selectedEntries.length === 2 ? (
              <Card className="compare-card">
                <CardHeader
                  icon={GitCompareArrows}
                  title="Comparison"
                  description="Attempt A is the selected record currently earlier in the list; Attempt B is the other selection."
                />
                <CompareTable entries={selectedEntries} />
              </Card>
            ) : null}

            <ul className="results-list">
              {history.map((entry) => {
                const selected = selectedIds.includes(entry.id);
                return (
                  <li className={`results-row ${selected ? 'results-row--selected' : ''}`.trim()} key={entry.id}>
                    <label className="results-row__select">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleCompare(entry.id)}
                        aria-label={`Select attempt from ${formatDateTime(entry.submittedAt)} for comparison`}
                      />
                      <span className="results-row__checkbox" aria-hidden="true">{selected ? <Check size={14} /> : null}</span>
                    </label>

                    <div className="results-row__main">
                      <div className="results-row__date">{formatDateTime(entry.submittedAt)}</div>
                      <p className="results-row__meta">
                        Version {entry.version ?? 1} · {formatDuration(entry.durationSeconds)} · {entry.answered ?? 0}/50 answered
                      </p>
                      <div className="results-row__badges">
                        <LevelBadge level={entry.estimatedLevel ?? 'A1'} showName />
                        <Badge tone="soft">{entry.cefrConfidence ?? 'moderate'} confidence</Badge>
                        {entry.cefrRecommendedLevel ? <Badge tone="info">Next: {entry.cefrRecommendedLevel}</Badge> : null}
                      </div>
                    </div>

                    <dl className="results-row__stats">
                      <div><dt>Accuracy</dt><dd>{Number(entry.percentage ?? 0).toFixed(1)}%</dd></div>
                      <div><dt>IELTS range</dt><dd>{ieltsRange(entry)}</dd></div>
                      <div><dt>Correct / wrong / blank</dt><dd>{entry.correct ?? 0} / {entry.incorrect ?? 0} / {entry.unanswered ?? 0}</dd></div>
                    </dl>

                    <div className="results-row__actions">
                      <Button size="sm" variant="secondary" to={`/results/${entry.id}`}>Review</Button>
                      <IconButton
                        label={`Delete record from ${formatDate(entry.submittedAt)}`}
                        className="icon-button--danger"
                        onClick={() => setDeletingId(entry.id)}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
            </ul>

            <InlineNotice tone="info">
              Comparison is descriptive, not a statistical significance test. Question sets and timers can differ between attempts.
            </InlineNotice>

            <div className="history-actions">
              <Button variant="secondary" onClick={() => setClearOpen(true)}>
                <Trash2 size={17} aria-hidden="true" />
                Clear all history
              </Button>
              <Button to="/test">
                Take another test
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </div>
          </>
        )}

        <Modal
          open={deletingId !== null}
          onClose={() => setDeletingId(null)}
          title="Delete this record?"
          description="This cannot be undone. The record will be removed from your local history."
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeletingId(null)}>Cancel</Button>
              <Button variant="danger" onClick={confirmDelete}>Delete record</Button>
            </>
          }
        >
          <p>Only this saved attempt will be deleted. Your other results are unchanged.</p>
        </Modal>

        <Modal
          open={clearOpen}
          onClose={() => setClearOpen(false)}
          title="Clear all local history?"
          description={`This will delete all ${history.length} saved attempt${history.length === 1 ? '' : 's'} and the latest result shortcut.`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setClearOpen(false)}>Cancel</Button>
              <Button variant="danger" onClick={confirmClear}>Clear all</Button>
            </>
          }
        >
          <p>This action cannot be undone. Settings and any unfinished test draft are not affected.</p>
        </Modal>
      </div>
    </div>
  );
}
