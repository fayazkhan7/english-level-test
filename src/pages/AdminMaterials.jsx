import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Badge, LevelBadge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { EmptyState, ErrorState, InlineNotice, LoadingState } from '../components/ui/States.jsx';
import {
  MATERIAL_LEVELS,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  buildPdfPublicUrl,
  createMaterialId,
  formatFileSize,
  loadMaterialsIndex,
  readPdfFile,
  sanitizeFileName,
  validateMaterialDraft,
  validatePdfFile,
} from '../services/materialsService.js';
import {
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO,
  publishMaterials,
  redactSecret,
  validateFineGrainedToken,
} from '../services/githubPublisher.js';

const EMPTY_FORM = {
  type: 'pdf',
  title: '',
  description: '',
  level: 'A1',
  url: '',
  file: null,
};

function serializeItems(list) {
  return JSON.stringify(list.map((item) => [
    item.id,
    item.type,
    item.level,
    item.title,
    item.description,
    item.url,
    item.fileName ?? '',
    item.size ?? 0,
  ]));
}

export default function AdminMaterials() {
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [items, setItems] = useState([]);
  const [publishedItems, setPublishedItems] = useState([]);
  const [pendingUploads, setPendingUploads] = useState({});
  const [deletedPaths, setDeletedPaths] = useState([]);

  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [fileError, setFileError] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);

  const [notice, setNotice] = useState('');
  const [publishState, setPublishState] = useState('idle');
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [publishError, setPublishError] = useState('');
  const [success, setSuccess] = useState(null);
  const editorRef = useRef(null);

  const loadIndex = useCallback(async () => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const index = await loadMaterialsIndex();
      setItems(index.items);
      setPublishedItems(index.items);
      setPendingUploads({});
      setDeletedPaths([]);
      setLoadStatus('ready');
    } catch (error) {
      setLoadError(error?.message || 'Learning materials could not be loaded.');
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadStatus('loading');
      setLoadError('');
      try {
        const index = await loadMaterialsIndex();
        if (!active) return;
        setItems(index.items);
        setPublishedItems(index.items);
        setPendingUploads({});
        setDeletedPaths([]);
        setLoadStatus('ready');
      } catch (error) {
        if (!active) return;
        setLoadError(error?.message || 'Learning materials could not be loaded.');
        setLoadStatus('error');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const isDirty = useMemo(() => (
    Object.keys(pendingUploads).length > 0
    || deletedPaths.length > 0
    || serializeItems(items) !== serializeItems(publishedItems)
  ), [items, publishedItems, pendingUploads, deletedPaths]);

  const pendingCount = useMemo(() => {
    if (!isDirty) return 0;
    let count = deletedPaths.length;
    const publishedById = new Map(publishedItems.map((item) => [item.id, item]));
    for (const item of items) {
      const previous = publishedById.get(item.id);
      if (!previous) {
        count += 1;
      } else if (serializeItems([previous]) !== serializeItems([item]) || pendingUploads[item.id]) {
        count += 1;
      }
    }
    return Math.max(1, count);
  }, [items, publishedItems, pendingUploads, deletedPaths, isDirty]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFileError('');
    setFileInputKey((value) => value + 1);
  };

  const openAdd = () => {
    setEditingId('new');
    setForm(EMPTY_FORM);
    setFormError('');
    setFileError('');
    setFileInputKey((value) => value + 1);
    setSuccess(null);
    setNotice('');
    window.setTimeout(() => editorRef.current?.scrollIntoView?.({ block: 'start' }), 0);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      type: item.type,
      title: item.title,
      description: item.description,
      level: item.level,
      url: item.type === 'video' ? item.url : '',
      file: null,
    });
    setFormError('');
    setFileError('');
    setFileInputKey((value) => value + 1);
    setSuccess(null);
    setNotice('');
    window.setTimeout(() => editorRef.current?.scrollIntoView?.({ block: 'start' }), 0);
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setForm((current) => ({ ...current, file: null }));
      setFileError('');
      return;
    }
    const check = validatePdfFile(file);
    if (!check.ok) {
      setForm((current) => ({ ...current, file: null }));
      setFileError(check.error);
      return;
    }
    setFileError('');
    setForm((current) => ({ ...current, file }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError('');
    setNotice('');
    setSuccess(null);

    if (editingId === 'new') {
      const result = validateMaterialDraft(form, { publishedItems });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      const id = createMaterialId(form.type);
      const now = new Date().toISOString();
      let item;
      if (form.type === 'pdf') {
        item = {
          id,
          type: 'pdf',
          level: result.value.level,
          title: result.value.title,
          description: result.value.description,
          url: buildPdfPublicUrl(id),
          fileName: sanitizeFileName(form.file.name),
          size: form.file.size,
          addedAt: now,
          updatedAt: now,
        };
        setPendingUploads((current) => ({ ...current, [id]: form.file }));
      } else {
        item = {
          id,
          type: 'video',
          level: result.value.level,
          title: result.value.title,
          description: result.value.description,
          url: result.value.url,
          addedAt: now,
          updatedAt: now,
        };
      }
      setItems((current) => [...current, item]);
      setNotice('Added to pending changes. Publish to make it visible on the public page.');
      resetForm();
      return;
    }

    const existing = items.find((item) => item.id === editingId);
    if (!existing) {
      setFormError('This material is no longer in the list.');
      return;
    }
    const result = validateMaterialDraft(form, { existing, publishedItems });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    const now = new Date().toISOString();
    let updated = {
      ...existing,
      level: result.value.level,
      title: result.value.title,
      description: result.value.description,
      updatedAt: now,
    };
    if (existing.type === 'video') {
      updated.url = result.value.url;
    }
    if (existing.type === 'pdf' && form.file) {
      updated = {
        ...updated,
        fileName: sanitizeFileName(form.file.name),
        size: form.file.size,
      };
      setPendingUploads((current) => ({ ...current, [existing.id]: form.file }));
    }
    setItems((current) => current.map((item) => (item.id === existing.id ? updated : item)));
    setNotice('Saved to pending changes. Publish to apply.');
    resetForm();
  };

  const handleDelete = (item) => {
    const wasPublished = publishedItems.some((entry) => entry.id === item.id);
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    setPendingUploads((current) => {
      if (!current[item.id]) return current;
      const next = { ...current };
      delete next[item.id];
      return next;
    });
    if (wasPublished && item.type === 'pdf') {
      const repoPath = `public/${item.url}`;
      setDeletedPaths((current) => (current.includes(repoPath) ? current : [...current, repoPath]));
    }
    if (editingId === item.id) resetForm();
    setNotice('Removed from the working list. Publish to apply.');
    setSuccess(null);
  };

  const releaseToken = () => {
    setToken('');
    setShowToken(false);
  };

  const handlePublish = async () => {
    if (!isDirty || publishState === 'publishing') return;
    const tokenCheck = validateFineGrainedToken(token);
    if (!tokenCheck.ok) {
      setPublishState('error');
      setPublishError(tokenCheck.error);
      setSuccess(null);
      return;
    }

    setPublishState('publishing');
    setPublishError('');
    setSuccess(null);
    setNotice('');
    setProgress({ percent: 2, message: 'Preparing PDF files…' });

    try {
      const uploadEntries = Object.entries(pendingUploads);
      const uploads = [];
      for (let index = 0; index < uploadEntries.length; index += 1) {
        const [id, file] = uploadEntries[index];
        const item = items.find((entry) => entry.id === id);
        if (!item) continue;
        setProgress({
          percent: 2 + Math.round((index / Math.max(1, uploadEntries.length)) * 8),
          message: `Reading ${file.name} (${index + 1} of ${uploadEntries.length})…`,
        });
        const { base64, size } = await readPdfFile(file);
        uploads.push({
          path: `public/${item.url}`,
          base64,
          size,
          id,
        });
      }

      const result = await publishMaterials({
        token: tokenCheck.value,
        items,
        uploads,
        deletedPaths,
        onProgress: ({ percent, message }) => {
          setProgress({ percent: 10 + Math.round(percent * 0.9), message });
        },
      });

      const published = result.index.items;
      setItems(published);
      setPublishedItems(published);
      setPendingUploads({});
      setDeletedPaths([]);
      setPublishState('success');
      setProgress({ percent: 100, message: 'Published successfully.' });
      setSuccess({
        commitSha: result.commitSha,
        commitUrl: result.commitUrl,
        repo: result.repo,
        branch: result.branch,
      });
    } catch (error) {
      setPublishState('error');
      setPublishError(redactSecret(
        error?.message || 'Publishing failed. Please try again.',
        tokenCheck.value,
      ));
    }
  };

  const editingItem = editingId && editingId !== 'new'
    ? items.find((item) => item.id === editingId) ?? null
    : null;

  return (
    <div className="page admin-page">
      <PageIntro
        eyebrow="Admin"
        title="Learning materials publishing"
        description="Add, edit, or remove PDFs and YouTube links. Changes stay staged in this browser until you publish them as one commit to GitHub, after which GitHub Pages redeploys the public library."
        actions={(
          <Button to="/materials" variant="secondary" size="sm">
            <BookOpen size={16} aria-hidden="true" />
            View Learning Materials
          </Button>
        )}
      />

      <div className="container page-sections admin-layout">
        <Card className="admin-token-card">
          <CardHeader
            icon={KeyRound}
            title="GitHub access"
            description={`Publishing targets ${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO} on branch ${DEFAULT_GITHUB_BRANCH}. Use a fine-grained token limited to this repository with Contents read and write permission.`}
            actions={<Badge tone="soft">Memory only</Badge>}
          />
          <div className="admin-token-field">
            <label htmlFor="admin-github-token">Fine-grained GitHub token</label>
            <div className="admin-token-input">
              <input
                id="admin-github-token"
                type={showToken ? 'text' : 'password'}
                value={token}
                placeholder="github_pat_..."
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => {
                  setToken(event.target.value);
                  if (publishState === 'error') setPublishError('');
                }}
              />
              <button
                type="button"
                className="icon-button admin-token-toggle"
                aria-label={showToken ? 'Hide token' : 'Show token'}
                aria-pressed={showToken}
                onClick={() => setShowToken((value) => !value)}
              >
                {showToken ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <div className="admin-token-actions">
              <Button variant="ghost" size="sm" onClick={releaseToken} disabled={!token}>
                Clear token
              </Button>
            </div>
          </div>
          <p className="admin-token-note">
            The token stays in this tab&apos;s memory only. It is never saved to storage, logged, or included in the
            commit. Signing in with the demo account does not grant write access — a valid token is still required.
          </p>
        </Card>

        {editingId ? (
          <Card className="admin-editor-card" ref={editorRef}>
            <CardHeader
              icon={editingId === 'new' ? Plus : Pencil}
              title={editingId === 'new' ? 'Add a material' : 'Edit material'}
              description={editingId === 'new'
                ? 'Choose a PDF up to 25 MB or a valid YouTube link. Titles and descriptions are sanitized before saving.'
                : 'Update the details. For videos you can also change the YouTube link; for PDFs you can optionally replace the file.'}
              actions={(
                <Button variant="ghost" size="sm" onClick={resetForm}>
                  <X size={16} aria-hidden="true" />
                  Cancel
                </Button>
              )}
            />
            <form className="admin-form" onSubmit={handleSubmit} noValidate>
              <div className="admin-form__row">
                <div className="admin-field">
                  <label htmlFor="admin-material-type">Material type</label>
                  <select
                    id="admin-material-type"
                    value={form.type}
                    disabled={Boolean(editingItem)}
                    onChange={(event) => {
                      const nextType = event.target.value;
                      setForm((current) => ({
                        ...current,
                        type: nextType,
                        url: '',
                        file: null,
                      }));
                      setFileError('');
                      setFormError('');
                      setFileInputKey((value) => value + 1);
                    }}
                  >
                    <option value="pdf">PDF document</option>
                    <option value="video">YouTube video</option>
                  </select>
                </div>

                <div className="admin-field admin-field--level">
                  <label htmlFor="admin-material-level">CEFR level</label>
                  <select
                    id="admin-material-level"
                    value={form.level}
                    onChange={(event) => setForm((current) => ({ ...current, level: event.target.value }))}
                  >
                    {MATERIAL_LEVELS.map((level) => (
                      <option key={level} value={level}>{level}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-field">
                <label htmlFor="admin-material-title">Title</label>
                <input
                  id="admin-material-title"
                  type="text"
                  value={form.title}
                  maxLength={MAX_TITLE_LENGTH}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  aria-invalid={formError && /title/i.test(formError) ? 'true' : undefined}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="admin-material-description">Description</label>
                <textarea
                  id="admin-material-description"
                  rows={3}
                  value={form.description}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  aria-invalid={formError && /description/i.test(formError) ? 'true' : undefined}
                />
                <p className="admin-field__hint">{form.description.length}/{MAX_DESCRIPTION_LENGTH} characters</p>
              </div>

              {form.type === 'video' ? (
                <div className="admin-field">
                  <label htmlFor="admin-material-url">YouTube URL</label>
                  <input
                    id="admin-material-url"
                    type="url"
                    value={form.url}
                    placeholder="https://www.youtube.com/watch?v=..."
                    onChange={(event) => setForm((current) => ({ ...current, url: event.target.value }))}
                    aria-invalid={formError && /youtube/i.test(formError) ? 'true' : undefined}
                  />
                  <p className="admin-field__hint">Accepts youtube.com/watch, youtu.be, /shorts, /embed, and /live links.</p>
                </div>
              ) : (
                <div className="admin-field">
                  <label htmlFor="admin-material-file">PDF file</label>
                  <input
                    key={fileInputKey}
                    id="admin-material-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    aria-invalid={fileError || (formError && /PDF/i.test(formError)) ? 'true' : undefined}
                  />
                  <p className="admin-field__hint">PDF only, up to 25 MB.</p>
                  {editingItem?.type === 'pdf' && editingItem.fileName ? (
                    <p className="admin-field__current">
                      Current file: {editingItem.fileName}
                      {editingItem.size ? ` (${formatFileSize(editingItem.size)})` : ''}
                    </p>
                  ) : null}
                  {form.file ? (
                    <p className="admin-field__current">
                      Selected file: {sanitizeFileName(form.file.name)} ({formatFileSize(form.file.size)})
                    </p>
                  ) : null}
                  {fileError ? <p className="admin-field__error" role="alert">{fileError}</p> : null}
                  {!fileError && formError && /PDF/i.test(formError) ? (
                    <p className="admin-field__error" role="alert">{formError}</p>
                  ) : null}
                </div>
              )}

              {formError && !(form.type === 'pdf' && /PDF/i.test(formError)) ? (
                <p className="admin-form__error" role="alert">{formError}</p>
              ) : null}

              <div className="admin-form__actions">
                <Button type="submit" variant="primary">
                  {editingId === 'new' ? 'Add to draft' : 'Save changes'}
                </Button>
                <Button type="button" variant="secondary" onClick={resetForm}>Cancel</Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card className="admin-list-card">
          <CardHeader
            icon={BookOpen}
            title="Materials"
            description={loadStatus === 'ready'
              ? `${items.length} item${items.length === 1 ? '' : 's'} in the working list. Published items appear on the public Learning Materials page after deployment.`
              : 'Loading the published index.'}
            actions={loadStatus === 'ready' ? (
              <Button variant="secondary" size="sm" onClick={openAdd}>
                <Plus size={16} aria-hidden="true" />
                Add material
              </Button>
            ) : null}
          />

          {loadStatus === 'loading' ? (
            <LoadingState
              title="Loading published materials"
              description="Reading the latest materials index."
              rows={2}
              headingLevel={3}
            />
          ) : null}

          {loadStatus === 'error' ? (
            <ErrorState
              title="Materials could not be loaded"
              description={loadError}
              onRetry={loadIndex}
              headingLevel={3}
            />
          ) : null}

          {loadStatus === 'ready' && items.length === 0 ? (
            <EmptyState
              compact
              icon={BookOpen}
              headingLevel={3}
              title="No materials in the working list"
              description="Add a PDF or YouTube video, then publish to commit it to the repository."
            />
          ) : null}

          {loadStatus === 'ready' && items.length > 0 ? (
            <ul className="admin-material-list">
              {items.map((item) => {
                const pendingFile = pendingUploads[item.id];
                const isNew = !publishedItems.some((entry) => entry.id === item.id);
                return (
                  <li className="admin-material-row" key={item.id}>
                    <div className="admin-material-row__main">
                      <div className="admin-material-row__badges">
                        <span className={`admin-type admin-type--${item.type}`}>
                          {item.type === 'pdf'
                            ? <FileText size={14} aria-hidden="true" />
                            : <Video size={15} aria-hidden="true" />}
                          {item.type === 'pdf' ? 'PDF' : 'YouTube'}
                        </span>
                        <LevelBadge level={item.level} size="sm" />
                        {isNew ? <Badge tone="warning" size="sm">New</Badge> : null}
                        {pendingFile ? <Badge tone="info" size="sm">New file</Badge> : null}
                      </div>
                      <h3 className="admin-material-row__title">{item.title}</h3>
                      <p className="admin-material-row__description">{item.description}</p>
                      <p className="admin-material-row__meta">
                        {item.type === 'pdf'
                          ? `${pendingFile ? sanitizeFileName(pendingFile.name) : item.fileName || `${item.id}.pdf`}${item.size ? ` · ${formatFileSize(pendingFile?.size ?? item.size)}` : ''}`
                          : item.url}
                      </p>
                    </div>
                    <div className="admin-material-row__actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEdit(item)}
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(item)}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {notice ? <InlineNotice tone="info">{notice}</InlineNotice> : null}
        </Card>

        <Card className="admin-publish-card">
          <CardHeader
            icon={CloudUpload}
            title="Publish changes"
            description="Publishing uploads any new PDFs, updates materials.json, removes deleted PDFs, and creates one commit on the main branch without force-pushing."
            actions={isDirty ? <Badge tone="warning">{pendingCount} pending</Badge> : <Badge tone="soft">No pending changes</Badge>}
          />

          <div className="admin-publish__body">
            <Button
              variant="primary"
              size="lg"
              onClick={handlePublish}
              loading={publishState === 'publishing'}
              disabled={!isDirty || publishState === 'publishing'}
            >
              {publishState === 'publishing' ? 'Publishing…' : 'Publish changes'}
            </Button>
            <p className="admin-publish__hint">
              {isDirty
                ? 'Your staged changes are local to this tab until publishing succeeds.'
                : 'Make a change above to enable publishing.'}
            </p>
          </div>

          {publishState === 'publishing' ? (
            <div className="admin-progress" role="status" aria-live="polite">
              <div className="admin-progress__head">
                <span>{progress.message || 'Publishing to GitHub…'}</span>
                <strong>{progress.percent}%</strong>
              </div>
              <div
                className="admin-progress__track"
                role="progressbar"
                aria-label="Publishing progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
              >
                <span className="admin-progress__fill" style={{ width: `${progress.percent}%` }} />
              </div>
            </div>
          ) : null}

          {publishState === 'success' && success ? (
            <div className="admin-publish__success" role="status">
              <CheckCircle2 size={20} aria-hidden="true" />
              <div>
                <strong>Published to {success.repo} on {success.branch}.</strong>
                <p>
                  Commit <code>{success.commitSha.slice(0, 7)}</code> created. GitHub Pages will redeploy shortly.
                </p>
                <a href={success.commitUrl} target="_blank" rel="noopener noreferrer">
                  View commit on GitHub
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : null}

          {publishState === 'error' && publishError ? (
            <p className="admin-publish__error" role="alert">{publishError}</p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
