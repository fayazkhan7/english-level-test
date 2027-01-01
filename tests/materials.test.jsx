import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { appRoutes } from '../src/routes.jsx';
import { AuthProvider, AUTH_SESSION_KEY } from '../src/auth/AuthProvider.jsx';
import { SettingsProvider } from '../src/settings/SettingsProvider.jsx';
import {
  MAX_PDF_BYTES,
  buildPdfPublicUrl,
  normalizeMaterial,
  normalizeMaterialsIndex,
  normalizeYouTubeUrl,
  readPdfFile,
  resolveMaterialHref,
  sanitizeFileName,
  sanitizePlainText,
  validateMaterialDraft,
  validatePdfFile,
} from '../src/services/materialsService.js';
import {
  PublishError,
  publishMaterials,
  redactSecret,
  validateFineGrainedToken,
} from '../src/services/githubPublisher.js';

const originalFetch = globalThis.fetch;
const originalMatchMedia = window.matchMedia;

const SAMPLE_ITEMS = [
  {
    id: 'pdf-1',
    type: 'pdf',
    level: 'A1',
    title: 'Everyday Grammar Guide',
    description: 'Plain explanations of present simple and articles.',
    url: 'materials/pdf-1.pdf',
    fileName: 'everyday-grammar.pdf',
    size: 2048,
  },
  {
    id: 'video-1',
    type: 'video',
    level: 'B2',
    title: 'Speaking Fluency Workshop',
    description: 'A practical video on linking ideas naturally.',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  },
];

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

function mockIndexFetch(items = []) {
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('materials.json')) {
      return jsonResponse({ version: 1, updatedAt: '2027-01-01T00:00:00.000Z', items });
    }
    throw new Error(`Unexpected fetch request: ${url}`);
  });
  return globalThis.fetch;
}

function renderApp(initialEntries = ['/']) {
  window.sessionStorage.setItem(AUTH_SESSION_KEY, 'active');
  const router = createMemoryRouter(appRoutes, { initialEntries });
  const utils = render(
    <SettingsProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </SettingsProvider>,
  );
  return { router, ...utils };
}

function makePdfFile(name = 'guide.pdf', { size = 8, content = '%PDF-1.4' } = {}) {
  const bytes = new TextEncoder().encode(content);
  const file = new File([bytes], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => bytes.buffer.slice(0),
  });
  if (size > bytes.length) {
    Object.defineProperty(file, 'size', { value: size });
  }
  return file;
}

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
  window.scrollTo = vi.fn();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
  if (originalFetch === undefined) delete globalThis.fetch;
  else globalThis.fetch = originalFetch;
});

describe('materials validation and sanitisation', () => {
  test('sanitizes titles, descriptions, and file names', () => {
    expect(sanitizePlainText('  <b>Hello</b>\u0007   world  ')).toBe('Hello world');
    expect(sanitizePlainText('x'.repeat(700), 120)).toHaveLength(120);
    expect(sanitizeFileName('C:\\Users\\me\\My Guide?.PDF')).toBe('My Guide.pdf');
    expect(sanitizeFileName('notes.txt')).toBe('notes.txt.pdf');
    expect(sanitizeFileName('   ')).toBe('document.pdf');
  });

  test('normalizes valid YouTube URLs and rejects unsafe or invalid ones', () => {
    expect(normalizeYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s'))
      .toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(normalizeYouTubeUrl('https://youtu.be/dQw4w9WgXcQ'))
      .toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(normalizeYouTubeUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ'))
      .toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(normalizeYouTubeUrl('https://www.youtube.com/embed/dQw4w9WgXcQ'))
      .toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(normalizeYouTubeUrl('https://www.youtube.com/live/dQw4w9WgXcQ'))
      .toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    for (const invalid of [
      '',
      'not a url',
      'javascript:alert(1)',
      'https://example.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=short',
      'https://youtu.be/',
      'https://www.youtube.com/channel/abc123',
    ]) {
      expect(normalizeYouTubeUrl(invalid), `${invalid} should be rejected`).toBeNull();
    }
  });

  test('accepts only real PDFs up to 25 MB', () => {
    expect(validatePdfFile(makePdfFile()).ok).toBe(true);
    expect(validatePdfFile(null).ok).toBe(false);
    expect(validatePdfFile(makePdfFile('guide.txt')).ok).toBe(false);
    expect(validatePdfFile({ name: 'guide.pdf', type: 'image/png', size: 100 }).ok).toBe(false);
    expect(validatePdfFile({ name: 'guide.pdf', type: 'application/pdf', size: 0 }).ok).toBe(false);
    expect(validatePdfFile({ name: 'guide.pdf', type: 'application/pdf', size: MAX_PDF_BYTES + 1 }).error)
      .toMatch(/25 MB/);
  });

  test('reads PDF bytes and rejects files without a PDF header', async () => {
    const result = await readPdfFile(makePdfFile('guide.pdf', { content: '%PDF-1.4' }));
    expect(atob(result.base64)).toBe('%PDF-1.4');
    expect(result.size).toBe(8);

    await expect(readPdfFile(makePdfFile('fake.pdf', { content: 'not a pdf' })))
      .rejects.toThrow(/valid PDF/i);
    await expect(readPdfFile(makePdfFile('fake.txt'))).rejects.toThrow(/Only PDF/i);
  });

  test('normalizes the published index and drops invalid duplicates', () => {
    const index = normalizeMaterialsIndex({
      version: 1,
      updatedAt: '2027-01-01T00:00:00.000Z',
      items: [
        SAMPLE_ITEMS[0],
        SAMPLE_ITEMS[0],
        { ...SAMPLE_ITEMS[1], url: 'https://evil.example/watch?v=dQw4w9WgXcQ' },
        { ...SAMPLE_ITEMS[1], level: 'Z9' },
        { ...SAMPLE_ITEMS[1], title: '<script>alert(1)</script>' },
        SAMPLE_ITEMS[1],
      ],
    });
    expect(index.items).toHaveLength(2);
    expect(index.items[0].id).toBe('pdf-1');
    expect(index.items[1].id).toBe('video-1');
    expect(normalizeMaterial({ ...SAMPLE_ITEMS[0], level: 'A0' })).toBeNull();
    expect(normalizeMaterial({ ...SAMPLE_ITEMS[0], title: '<script>alert(1)</script>' })).toBeNull();
  });

  test('validates draft materials for new and existing items', () => {
    const base = { type: 'video', level: 'B1', title: 'Lesson', description: 'Useful lesson' };

    expect(validateMaterialDraft({ ...base, url: 'https://youtu.be/dQw4w9WgXcQ' }).ok).toBe(true);
    expect(validateMaterialDraft({ ...base, url: 'https://example.com/video' }).error).toMatch(/YouTube/i);
    expect(validateMaterialDraft({ ...base, title: '   ', url: 'https://youtu.be/dQw4w9WgXcQ' }).error)
      .toMatch(/title/i);
    expect(validateMaterialDraft({ ...base, level: 'D1', url: 'https://youtu.be/dQw4w9WgXcQ' }).error)
      .toMatch(/CEFR/i);

    const pdfDraft = { type: 'pdf', level: 'A1', title: 'Guide', description: 'A guide' };
    expect(validateMaterialDraft(pdfDraft).error).toMatch(/PDF/i);
    expect(validateMaterialDraft({ ...pdfDraft, file: makePdfFile() }).ok).toBe(true);

    const existing = { id: 'pdf-old', type: 'pdf', level: 'A1', title: 'Old', description: 'Old', url: 'materials/pdf-old.pdf' };
    expect(validateMaterialDraft({ ...pdfDraft, type: '' }, { existing }).ok).toBe(true);
  });

  test('resolves public asset and material URLs', () => {
    expect(buildPdfPublicUrl('pdf-1')).toBe('materials/pdf-1.pdf');
    expect(resolveMaterialHref(SAMPLE_ITEMS[0])).toBe('/materials/pdf-1.pdf');
    expect(resolveMaterialHref(SAMPLE_ITEMS[1])).toBe(SAMPLE_ITEMS[1].url);
  });
});

describe('GitHub publisher', () => {
  const TOKEN = 'github_pat_11AAABBBCCC_abcdefghijklmnopqrstuvwxyz0123456789';

  test('accepts only fine-grained tokens and redacts secrets from errors', () => {
    expect(validateFineGrainedToken(TOKEN).ok).toBe(true);
    expect(validateFineGrainedToken('').ok).toBe(false);
    expect(validateFineGrainedToken('ghp_1234567890abcdefghijklmnop').ok).toBe(false);
    expect(validateFineGrainedToken('github_pat_short').ok).toBe(false);
    expect(redactSecret(`failed with ${TOKEN}`, TOKEN)).toBe('failed with [redacted]');
  });

  test('publishes blobs, index, and deletions atomically without force', async () => {
    const calls = [];
    const responses = [
      { object: { sha: 'head-sha' } },
      { tree: { sha: 'base-tree' } },
      { sha: 'pdf-blob-sha' },
      { sha: 'index-blob-sha' },
      { sha: 'new-tree-sha' },
      { sha: 'new-commit-sha' },
      { ref: 'refs/heads/main' },
    ];
    const fetchImpl = vi.fn(async (url, init = {}) => {
      calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
      return jsonResponse(responses.shift());
    });

    const items = [SAMPLE_ITEMS[1]];
    const progress = [];
    const result = await publishMaterials({
      token: TOKEN,
      items,
      uploads: [{ path: 'public/materials/pdf-new.pdf', base64: 'JVBERi0xLjQ=' }],
      deletedPaths: ['public/materials/pdf-old.pdf', 'public/materials/pdf-new.pdf'],
      updatedAt: '2027-01-01T00:00:00.000Z',
      fetchImpl,
      onProgress: (entry) => progress.push(entry),
    });

    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'GET https://api.github.com/repos/fayazkhan7/english-level-test/git/ref/heads/main',
      'GET https://api.github.com/repos/fayazkhan7/english-level-test/git/commits/head-sha',
      'POST https://api.github.com/repos/fayazkhan7/english-level-test/git/blobs',
      'POST https://api.github.com/repos/fayazkhan7/english-level-test/git/blobs',
      'POST https://api.github.com/repos/fayazkhan7/english-level-test/git/trees',
      'POST https://api.github.com/repos/fayazkhan7/english-level-test/git/commits',
      'PATCH https://api.github.com/repos/fayazkhan7/english-level-test/git/refs/heads/main',
    ]);
    for (const call of calls) {
      expect(call.headers.Authorization).toBe(`Bearer ${TOKEN}`);
      expect(JSON.stringify(call.body ?? '')).not.toContain(TOKEN);
    }

    expect(calls[2].body).toEqual({ content: 'JVBERi0xLjQ=', encoding: 'base64' });
    expect(calls[4].body.base_tree).toBe('base-tree');
    expect(calls[4].body.tree).toEqual([
      { path: 'public/materials/pdf-new.pdf', mode: '100644', type: 'blob', sha: 'pdf-blob-sha' },
      { path: 'public/materials.json', mode: '100644', type: 'blob', sha: 'index-blob-sha' },
      { path: 'public/materials/pdf-old.pdf', mode: '100644', type: 'blob', sha: null },
    ]);
    expect(calls[5].body.message).not.toMatch(/github_pat_|fayaz|ghp_/i);
    expect(calls[5].body.parents).toEqual(['head-sha']);
    expect(calls[6].body).toEqual({ sha: 'new-commit-sha', force: false });

    const indexBody = JSON.parse(calls[3].body.content);
    expect(calls[3].body.encoding).toBe('utf-8');
    expect(indexBody.items).toHaveLength(1);
    expect(indexBody.updatedAt).toBe('2027-01-01T00:00:00.000Z');
    expect(result.commitSha).toBe('new-commit-sha');
    expect(result.commitUrl).toBe('https://github.com/fayazkhan7/english-level-test/commit/new-commit-sha');
    expect(progress.at(-1).percent).toBe(100);
  });

  test('reports authorization failures without leaking the token', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ message: `Bad credentials for ${TOKEN}` }, 401));
    await expect(publishMaterials({ token: TOKEN, items: [], fetchImpl }))
      .rejects.toMatchObject({ name: 'PublishError', status: 401 });

    const validationFetch = vi.fn(async (url, init = {}) => {
      if (init.method === 'POST' && String(url).endsWith('/git/commits')) {
        return jsonResponse({ message: `Validation failed for ${TOKEN}` }, 422);
      }
      if (String(url).endsWith('/git/ref/heads/main')) return jsonResponse({ object: { sha: 'head' } });
      if (String(url).endsWith('/git/commits/head')) return jsonResponse({ tree: { sha: 'tree' } });
      if (String(url).endsWith('/git/blobs')) return jsonResponse({ sha: 'blob' });
      if (String(url).endsWith('/git/trees')) return jsonResponse({ sha: 'new-tree' });
      return jsonResponse({});
    });
    let caught;
    try {
      await publishMaterials({ token: TOKEN, items: [], fetchImpl: validationFetch });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PublishError);
    expect(caught.message).not.toContain(TOKEN);
    expect(caught.message).toContain('[redacted]');
  });

  test('rejects invalid upload paths and network failures before creating a commit', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(publishMaterials({
      token: TOKEN,
      items: [],
      uploads: [{ path: '../secret.pdf', base64: 'abc' }],
      fetchImpl,
    })).rejects.toThrow(/path is not valid/i);
    expect(fetchImpl).not.toHaveBeenCalled();

    await expect(publishMaterials({ token: TOKEN, items: [], fetchImpl }))
      .rejects.toThrow(/Could not reach GitHub/i);
  });
});

describe('Learning Materials page', () => {
  test('shows published materials with search, type, and level filters', async () => {
    mockIndexFetch(SAMPLE_ITEMS);
    renderApp(['/materials']);

    expect(screen.getByRole('heading', { level: 1, name: 'Learning Materials' })).toBeTruthy();
    expect(await screen.findByText('Everyday Grammar Guide')).toBeTruthy();
    expect(screen.getByText('Speaking Fluency Workshop')).toBeTruthy();
    expect(screen.getByText('Showing 2 of 2 materials')).toBeTruthy();

    const pdfLink = screen.getByRole('link', { name: /Open PDF/i });
    expect(pdfLink.getAttribute('href')).toBe('/materials/pdf-1.pdf');
    expect(pdfLink.getAttribute('target')).toBe('_blank');
    const videoLink = screen.getByRole('link', { name: /Watch on YouTube/i });
    expect(videoLink.getAttribute('href')).toBe(SAMPLE_ITEMS[1].url);

    fireEvent.change(screen.getByLabelText('Search materials'), { target: { value: 'grammar' } });
    expect(screen.getByText('Showing 1 of 2 materials')).toBeTruthy();
    expect(screen.queryByText('Speaking Fluency Workshop')).toBeNull();

    fireEvent.change(screen.getByLabelText('Search materials'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'video' } });
    expect(screen.getByText('Showing 1 of 2 materials')).toBeTruthy();
    expect(screen.getByText('Speaking Fluency Workshop')).toBeTruthy();
    expect(screen.queryByText('Everyday Grammar Guide')).toBeNull();

    fireEvent.change(screen.getByLabelText('CEFR level'), { target: { value: 'C2' } });
    expect(screen.getByText('Showing 0 of 2 materials')).toBeTruthy();
    expect(screen.getByText('No materials match these filters')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Showing 2 of 2 materials')).toBeTruthy();
    expect(screen.getByLabelText('Search materials').value).toBe('');
    expect(screen.getByLabelText('Type').value).toBe('all');
    expect(screen.getByLabelText('CEFR level').value).toBe('all');
  });

  test('shows an empty library state', async () => {
    mockIndexFetch([]);
    renderApp(['/materials']);
    expect(await screen.findByText('No learning materials yet')).toBeTruthy();
    expect(screen.getByText('Showing 0 of 0 materials')).toBeTruthy();
  });

  test('shows an error and retries loading the index', async () => {
    let attempts = 0;
    globalThis.fetch = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) throw new TypeError('offline');
      return jsonResponse({ version: 1, items: SAMPLE_ITEMS });
    });
    renderApp(['/materials']);
    expect(await screen.findByText('Learning materials are unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Everyday Grammar Guide')).toBeTruthy();
    expect(attempts).toBe(2);
  });
});

describe('Admin materials publishing', () => {
  function makeGithubMock({ indexItems = [] } = {}) {
    const githubCalls = [];
    globalThis.fetch = vi.fn(async (url, init = {}) => {
      const href = String(url);
      const method = init.method ?? 'GET';
      if (href.endsWith('materials.json')) {
        return jsonResponse({ version: 1, updatedAt: '2027-01-01T00:00:00.000Z', items: indexItems });
      }
      if (!href.startsWith('https://api.github.com/')) {
        throw new Error(`Unexpected fetch request: ${href}`);
      }
      githubCalls.push({ url: href, method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
      if (href.endsWith('/git/ref/heads/main') && method === 'GET') {
        return jsonResponse({ object: { sha: 'head-sha' } });
      }
      if (href.endsWith('/git/commits/head-sha')) {
        return jsonResponse({ tree: { sha: 'base-tree' } });
      }
      if (href.endsWith('/git/blobs')) {
        return jsonResponse({ sha: `blob-${githubCalls.length}` });
      }
      if (href.endsWith('/git/trees')) {
        return jsonResponse({ sha: 'new-tree-sha' });
      }
      if (href.endsWith('/git/commits')) {
        return jsonResponse({ sha: 'new-commit-sha' });
      }
      if (href.endsWith('/git/refs/heads/main') && method === 'PATCH') {
        return jsonResponse({ object: { sha: 'new-commit-sha' } });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });
    return githubCalls;
  }

  test('validates YouTube links and PDFs, stages changes, and requires a token to publish', async () => {
    makeGithubMock();
    renderApp(['/admin']);

    expect(screen.getByRole('heading', { level: 1, name: 'Learning materials publishing' })).toBeTruthy();
    expect(await screen.findByText('No materials in the working list')).toBeTruthy();
    const publishButton = screen.getByRole('button', { name: 'Publish changes' });
    expect(publishButton.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Add material/i }));
    fireEvent.change(screen.getByLabelText('Material type'), { target: { value: 'video' } });

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  <b>Fluency</b>   drill  ' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'A short speaking lesson.' } });
    fireEvent.change(screen.getByLabelText('YouTube URL'), { target: { value: 'https://example.com/nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    expect(screen.getByRole('alert').textContent).toMatch(/valid YouTube URL/i);

    fireEvent.change(screen.getByLabelText('YouTube URL'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    fireEvent.change(screen.getByLabelText('CEFR level'), { target: { value: 'B2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));

    expect(screen.getByText('Fluency drill')).toBeTruthy();
    expect(screen.getByText('1 pending')).toBeTruthy();
    expect(screen.getByText(/Added to pending changes/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish changes' }).disabled).toBe(false);

    // A malformed token never triggers a GitHub request.
    fireEvent.change(screen.getByLabelText('Fine-grained GitHub token'), { target: { value: 'ghp_classic' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    expect(screen.getByRole('alert').textContent).toMatch(/fine-grained GitHub token/i);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    // A PDF upload rejects non-PDF files at selection time.
    fireEvent.click(screen.getByRole('button', { name: /Add material/i }));
    fireEvent.change(screen.getByLabelText('Material type'), { target: { value: 'pdf' } });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Pronunciation notes' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Minimal pairs and stress.' } });
    fireEvent.change(screen.getByLabelText('PDF file'), {
      target: { files: [new File(['nope'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(screen.getAllByRole('alert').some((node) => /Only PDF files/i.test(node.textContent))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    expect(screen.getAllByRole('alert').some((node) => /Only PDF files|Choose a PDF/i.test(node.textContent)))
      .toBe(true);
    expect(screen.queryByText('Pronunciation notes')).toBeNull();

    fireEvent.change(screen.getByLabelText('PDF file'), {
      target: { files: [makePdfFile('pronunciation.pdf')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    expect(screen.getByText('Pronunciation notes')).toBeTruthy();
    expect(screen.getByText('2 pending')).toBeTruthy();
    expect(screen.getByText(/pronunciation\.pdf/)).toBeTruthy();
  });

  test('publishes staged PDFs and videos as one commit and never persists the token', async () => {
    const TOKEN = 'github_pat_11AAABBBCCC_abcdefghijklmnopqrstuvwxyz0123456789';
    const githubCalls = makeGithubMock();
    renderApp(['/admin']);
    await screen.findByText('No materials in the working list');

    fireEvent.click(screen.getByRole('button', { name: /Add material/i }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Phrasal verbs guide' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Fifteen common phrasal verbs.' } });
    fireEvent.change(screen.getByLabelText('CEFR level'), { target: { value: 'B1' } });
    fireEvent.change(screen.getByLabelText('PDF file'), {
      target: { files: [makePdfFile('phrasal-verbs.pdf')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    expect(screen.getByText('Phrasal verbs guide')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Fine-grained GitHub token'), { target: { value: TOKEN } });
    expect(screen.getByLabelText('Fine-grained GitHub token').getAttribute('type')).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show token' }));
    expect(screen.getByLabelText('Fine-grained GitHub token').getAttribute('type')).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    expect(await screen.findByText(/Published to fayazkhan7\/english-level-test on main/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /View commit on GitHub/i }).getAttribute('href'))
      .toBe('https://github.com/fayazkhan7/english-level-test/commit/new-commit-sha');
    expect(screen.getByText('No pending changes')).toBeTruthy();

    const treeCall = githubCalls.find((call) => call.url.endsWith('/git/trees'));
    const entries = treeCall.body.tree;
    expect(entries.some((entry) => entry.path === 'public/materials.json')).toBe(true);
    const pdfEntry = entries.find((entry) => entry.path.startsWith('public/materials/pdf-') && entry.path.endsWith('.pdf'));
    expect(pdfEntry).toBeTruthy();
    expect(pdfEntry.sha).toBeTruthy();
    // Material IDs stay URL-safe and align with the index entry.
    const indexBlobCall = githubCalls.filter((call) => call.url.endsWith('/git/blobs')).at(-1);
    const publishedIndex = JSON.parse(indexBlobCall.body.content);
    expect(publishedIndex.items).toHaveLength(1);
    expect(publishedIndex.items[0].title).toBe('Phrasal verbs guide');
    expect(publishedIndex.items[0].url).toMatch(/^materials\/pdf-[a-z0-9]+-[a-z0-9]+\.pdf$/);
    expect(entries.some((entry) => entry.path === `public/${publishedIndex.items[0].url}`)).toBe(true);

    const patchCall = githubCalls.find((call) => call.method === 'PATCH');
    expect(patchCall.body.force).toBe(false);
    for (const call of githubCalls) {
      expect(JSON.stringify(call.body ?? '')).not.toContain(TOKEN);
      expect(call.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    }
    expect(JSON.stringify(window.localStorage)).not.toContain(TOKEN);
    expect(JSON.stringify(window.sessionStorage)).not.toContain(TOKEN);
    expect(document.body.textContent).not.toContain(TOKEN);

    fireEvent.click(screen.getByRole('button', { name: 'Clear token' }));
    expect(screen.getByLabelText('Fine-grained GitHub token').value).toBe('');
  });

  test('deletes a published PDF and sends a tree deletion entry on publish', async () => {
    const TOKEN = 'github_pat_11AAABBBCCC_abcdefghijklmnopqrstuvwxyz0123456789';
    const publishedPdf = { ...SAMPLE_ITEMS[0] };
    const githubCalls = makeGithubMock({ indexItems: [publishedPdf] });
    renderApp(['/admin']);

    expect(await screen.findByText('Everyday Grammar Guide')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Everyday Grammar Guide' }));
    expect(screen.queryByText('Everyday Grammar Guide')).toBeNull();
    expect(screen.getByText('1 pending')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Fine-grained GitHub token'), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    expect(await screen.findByText(/Published to fayazkhan7\/english-level-test on main/i)).toBeTruthy();

    const treeCall = githubCalls.find((call) => call.url.endsWith('/git/trees'));
    expect(treeCall.body.tree).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: 'public/materials.json' }),
      { path: 'public/materials/pdf-1.pdf', mode: '100644', type: 'blob', sha: null },
    ]));
    const indexBlobCall = githubCalls.filter((call) => call.url.endsWith('/git/blobs')).at(-1);
    expect(JSON.parse(indexBlobCall.body.content).items).toEqual([]);
  });

  test('shows a publish error when GitHub rejects the token', async () => {
    const TOKEN = 'github_pat_11AAABBBCCC_abcdefghijklmnopqrstuvwxyz0123456789';
    globalThis.fetch = vi.fn(async (url, init = {}) => {
      if (String(url).endsWith('materials.json')) {
        return jsonResponse({ version: 1, items: [] });
      }
      if (init.method === 'GET') {
        return jsonResponse({ message: `Bad credentials ${TOKEN}` }, 401);
      }
      return jsonResponse({}, 500);
    });
    renderApp(['/admin']);
    await screen.findByText('No materials in the working list');

    fireEvent.click(screen.getByRole('button', { name: /Add material/i }));
    fireEvent.change(screen.getByLabelText('Material type'), { target: { value: 'video' } });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Lesson' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Useful lesson' } });
    fireEvent.change(screen.getByLabelText('YouTube URL'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));

    fireEvent.change(screen.getByLabelText('Fine-grained GitHub token'), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/GitHub rejected the token/i);
    expect(alert.textContent).not.toContain(TOKEN);
    expect(screen.getByText('1 pending')).toBeTruthy();
  });
});
