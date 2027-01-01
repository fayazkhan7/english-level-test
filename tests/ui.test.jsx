import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useState } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { appRoutes } from '../src/routes.jsx';
import { AuthProvider, AUTH_SESSION_KEY } from '../src/auth/AuthProvider.jsx';
import { Button } from '../src/components/ui/Button.jsx';
import { Accordion } from '../src/components/ui/Accordion.jsx';
import { Modal } from '../src/components/ui/Modal.jsx';
import { LevelScale } from '../src/components/ui/LevelScale.jsx';
import {
  DEFAULT_SETTINGS,
  SettingsProvider,
  SETTINGS_STORAGE_KEY,
} from '../src/settings/SettingsProvider.jsx';
import {
  clearDraft,
  clearHistory,
  loadDraft,
  loadHistory,
  loadLastResult,
  saveDraft,
  saveHistoryEntry,
  saveLastResult,
  STORAGE_KEYS,
} from '../src/services/storageService.js';
import {
  answerQuestion,
  createAttempt,
  submitAttempt,
} from '../src/engine/examinationEngine.js';
import { createExam } from '../src/engine/examBuilder.js';

const originalMatchMedia = window.matchMedia;
const originalFetch = globalThis.fetch;

function makeMedia(queryMatches = {}) {
  return vi.fn().mockImplementation((query) => {
    let matches = false;
    if (query.includes('prefers-color-scheme: dark')) matches = Boolean(queryMatches.dark);
    else if (query.includes('max-width')) matches = Boolean(queryMatches.mobile);
    return {
      matches,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    };
  });
}

function renderApp(initialEntries = ['/'], { authenticated = true } = {}) {
  if (authenticated) window.sessionStorage.setItem(AUTH_SESSION_KEY, 'active');
  else window.sessionStorage.removeItem(AUTH_SESSION_KEY);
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

function buildResult({
  id = 'result-1',
  seed = 'ui-test',
  submittedAt = '2026-01-15T10:00:00.000Z',
  correct = () => 'wrong',
} = {}) {
  const exam = createExam({
    version: 1,
    seed,
    now: new Date('2026-01-01T00:00:00.000Z'),
  });
  let attempt = createAttempt(exam, new Date('2026-01-01T00:00:00.000Z'));
  attempt.questions.forEach((question, index) => {
    const decision = correct(question, index);
    if (decision === 'unanswered') return;
    const chosen = decision === 'correct'
      ? question.correctIndex
      : (question.correctIndex + 1) % question.options.length;
    attempt = answerQuestion(attempt, index, chosen);
  });
  const result = submitAttempt(attempt, new Date(submittedAt)).result;
  return { ...result, id };
}

function makeDraft({ seed = 'ui-exam', timerMode = 'standard', mutate } = {}) {
  const exam = createExam({
    version: 1,
    seed,
    timerMode,
    now: new Date('2026-01-01T00:00:00.000Z'),
  });
  let attempt = createAttempt(exam, new Date('2026-01-01T00:00:00.000Z'));
  if (mutate) attempt = mutate(attempt);
  return attempt;
}

beforeEach(() => {
  window.matchMedia = makeMedia({ dark: false, mobile: false });
  window.scrollTo = vi.fn();
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('materials.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ version: 1, updatedAt: '2027-01-01T00:00:00.000Z', items: [] }),
      };
    }
    throw new Error(`Unexpected fetch request: ${url}`);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.matchMedia = originalMatchMedia;
  if (originalFetch === undefined) delete globalThis.fetch;
  else globalThis.fetch = originalFetch;
});

describe('UI primitives', () => {
  test('Button renders a router link for the to prop', () => {
    render(
      <MemoryRouter>
        <Button to="/test" variant="secondary">Start test</Button>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Start test' });
    expect(link.getAttribute('href')).toBe('/test');
    expect(link.className).toContain('btn--secondary');
  });

  test('Button shows a loading state and disables the control', () => {
    render(<Button loading>Saving</Button>);
    const button = screen.getByRole('button', { name: /saving/i });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  test('Accordion opens one item at a time', () => {
    const items = [
      { question: 'First question?', answer: 'First answer.' },
      { question: 'Second question?', answer: 'Second answer.' },
    ];
    render(<Accordion items={items} defaultOpen={0} />);
    const first = screen.getByRole('button', { name: 'First question?' });
    const second = screen.getByRole('button', { name: 'Second question?' });

    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(second.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(second);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
  });

  test('Modal is accessible, closes on Escape, and traps Tab focus', () => {
    const onClose = vi.fn();
    render(
      <Modal
        open
        onClose={onClose}
        title="Confirm action"
        description="Choose carefully."
        footer={(
          <>
            <button type="button">Cancel</button>
            <button type="button">Confirm</button>
          </>
        )}
      >
        <p>Body content</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('Body content')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));

    const confirm = screen.getByRole('button', { name: 'Confirm' });
    confirm.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('Modal can be opened and closed with external state', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open modal</button>
          <Modal open={open} onClose={() => setOpen(false)} title="Example">
            <p>Content</p>
          </Modal>
        </>
      );
    }

    render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open modal' }));
    expect(screen.getByRole('dialog', { name: 'Example' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('Lingua shell, top navigation, and routing', () => {
  test('renders all nine navigation links, skip link, theme selector, and active state', () => {
    const { router } = renderApp(['/']);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    const expected = [
      'Dashboard',
      'Start Test',
      'My Results',
      'Learning Materials',
      'Recommendations',
      'CEFR Guide',
      'IELTS Guide',
      'Settings',
      'About',
    ];
    for (const label of expected) {
      expect(within(nav).getByRole('link', { name: label })).toBeTruthy();
    }
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main-content');
    expect(document.getElementById('main-content').tagName).toBe('MAIN');
    expect(screen.getByRole('button', { name: 'Theme: White. Choose theme' })).toBeTruthy();
    expect(document.querySelector('.app-shell')).toBeTruthy();
    expect(document.getElementById('app-sidebar')).toBeNull();

    fireEvent.click(within(nav).getByRole('link', { name: 'Settings' }));
    expect(router.state.location.pathname).toBe('/settings');
    expect(within(nav).getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
  });

  test('active navigation matches every exact route, result details, and the exam shell', () => {
    const cases = [
      ['/', 'Dashboard'],
      ['/test', 'Start Test'],
      ['/results', 'My Results'],
      ['/materials', 'Learning Materials'],
      ['/recommendations', 'Recommendations'],
      ['/cefr', 'CEFR Guide'],
      ['/ielts', 'IELTS Guide'],
      ['/settings', 'Settings'],
      ['/about', 'About'],
    ];
    for (const [path, activeLabel] of cases) {
      const view = renderApp([path]);
      const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
      for (const [, label] of cases) {
        const current = within(nav).getByRole('link', { name: label }).getAttribute('aria-current');
        expect(current, `${path} should mark only ${activeLabel}`).toBe(label === activeLabel ? 'page' : null);
      }
      view.unmount();
    }

    const result = buildResult({ id: 'detail-1' });
    saveHistoryEntry(result);
    const detail = renderApp(['/results/detail-1']);
    const detailNav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(detailNav).getByRole('link', { name: 'My Results' }).getAttribute('aria-current')).toBe('page');
    expect(within(detailNav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    detail.unmount();

    saveDraft(makeDraft({ seed: 'exam-nav' }));
    renderApp(['/exam']);
    expect(screen.queryByRole('navigation', { name: 'Primary navigation' })).toBeNull();
  });

  test('mobile menu traps focus, closes on Escape, and restores focus', async () => {
    window.matchMedia = makeMedia({ mobile: true });
    renderApp(['/']);

    const nav = document.getElementById('site-nav');
    const toggle = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(nav.className).not.toContain('site-nav--open');
    expect(nav.inert).toBe(true);
    expect(nav.getAttribute('aria-hidden')).toBe('true');

    fireEvent.click(toggle);
    await waitFor(() => expect(document.getElementById('site-nav').className).toContain('site-nav--open'));
    const closeToggle = screen.getByRole('button', { name: 'Close navigation menu' });
    expect(closeToggle.getAttribute('aria-expanded')).toBe('true');
    expect(nav.inert).toBe(false);
    expect(nav.getAttribute('aria-hidden')).toBeNull();
    expect(document.body.style.overflow).toBe('hidden');

    const firstNavLink = within(nav).getByRole('link', { name: 'Dashboard' });
    expect(document.activeElement).toBe(firstNavLink);
    const focusable = Array.from(nav.querySelectorAll('a[href]'));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(document.getElementById('site-nav').className).not.toContain('site-nav--open'));
    expect(document.getElementById('site-nav').inert).toBe(true);
    expect(document.body.style.overflow).not.toBe('hidden');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open navigation menu' }));
  });

  test('mobile menu closes when a destination is chosen', async () => {
    window.matchMedia = makeMedia({ mobile: true });
    const { router } = renderApp(['/']);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const nav = await screen.findByRole('navigation', { name: 'Primary navigation' });
    fireEvent.click(within(nav).getByRole('link', { name: 'About' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/about'));
    expect(document.getElementById('site-nav').className).not.toContain('site-nav--open');
    expect(document.body.style.overflow).not.toBe('hidden');
    expect(document.getElementById('site-nav').inert).toBe(true);
  });

  test('every route renders without legacy branding', () => {
    const expectedHeadings = [
      ['/', 'Your English, clearly measured'],
      ['/test', 'Begin your 50-question assessment'],
      ['/results', 'Saved attempts and progress'],
      ['/recommendations', 'Your next steps will appear here'],
      ['/cefr', 'Six levels from beginner to proficient'],
      ['/ielts', /What Lingua can .* and cannot .* say about IELTS/],
      ['/materials', 'Learning Materials'],
      ['/admin', 'Learning materials publishing'],
      ['/settings', 'Appearance, motion, timer, and local data'],
      ['/about', 'A transparent, local-first English assessment'],
    ];
    for (const [path, heading] of expectedHeadings) {
      const { unmount } = renderApp([path]);
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeTruthy();
      expect(document.body.textContent).not.toMatch(/English Level Test/);
      expect(document.body.textContent).not.toMatch(/robot/i);
      unmount();
    }
  });

  test('redirects legacy /history to /results and unknown routes to the dashboard', async () => {
    const first = renderApp(['/history']);
    await waitFor(() => expect(first.router.state.location.pathname).toBe('/results'));
    first.unmount();

    const second = renderApp(['/does-not-exist']);
    await waitFor(() => expect(second.router.state.location.pathname).toBe('/'));
    expect(screen.getByRole('heading', { level: 1, name: 'Your English, clearly measured' })).toBeTruthy();
  });
});

describe('Dashboard, About, and guides', () => {
  test('dashboard shows empty states before any attempt', () => {
    renderApp(['/']);
    expect(screen.getByText('Take your first assessment')).toBeTruthy();
    expect(screen.getByText('Your per-level evidence will appear here after your first completed test.')).toBeTruthy();
    const main = document.getElementById('main-content');
    expect(within(main).getAllByRole('link', { name: /Start English Test/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Fayyaz Khan/)).toBeNull();
    expect(screen.queryByText(/fayazkhanisf@gmail\.com/)).toBeNull();
  });

  test('dashboard summarises the latest result and offers draft resume', () => {
    const result = buildResult({
      id: 'dash-1',
      seed: 'dash',
      submittedAt: '2026-02-01T09:30:00.000Z',
      correct: () => 'correct',
    });
    saveHistoryEntry(result);
    saveLastResult(result);
    expect(saveDraft(makeDraft({ seed: 'draft-resume' }))).toBe(true);

    renderApp(['/']);
    expect(screen.getByText('Latest result')).toBeTruthy();
    expect(screen.getByText('Recommended next: C2')).toBeTruthy();
    expect(screen.getAllByText(/8\.5–9\.0/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'Open result' }).getAttribute('href')).toBe('/results/dash-1');
    expect(screen.getByRole('link', { name: /Resume test \(0\/50\)/ }).getAttribute('href')).toBe('/exam');
    expect(screen.getByText(/unfinished 50-question test with 0 answers saved/i)).toBeTruthy();
  });

  test('About page carries owner, contact, and purpose; these appear nowhere else', () => {
    const { unmount } = renderApp(['/about']);
    expect(screen.getByText('Fayyaz Khan')).toBeTruthy();
    const mail = screen.getByRole('link', { name: 'fayazkhanisf@gmail.com' });
    expect(mail.getAttribute('href')).toBe('mailto:fayazkhanisf@gmail.com');
    expect(screen.getByRole('heading', { name: 'Why Lingua exists' })).toBeTruthy();
    expect(screen.getByText(/not an accredited certification body/i)).toBeTruthy();
    unmount();

    for (const path of ['/', '/test', '/results', '/recommendations', '/cefr', '/ielts', '/materials', '/admin', '/settings']) {
      const view = renderApp([path]);
      expect(document.body.textContent).not.toMatch(/Fayyaz Khan/);
      expect(document.body.textContent).not.toMatch(/fayazkhanisf@gmail\.com/);
      expect(document.body.textContent).not.toMatch(/Why Lingua exists/);
      view.unmount();
    }
  });

  test('CEFR Guide tabs support click and arrow-key selection', () => {
    renderApp(['/cefr']);
    const b1 = screen.getByRole('tab', { name: /B1/ });
    const b2 = screen.getByRole('tab', { name: /B2/ });
    expect(b1.getAttribute('aria-selected')).toBe('true');
    expect(b2.getAttribute('aria-selected')).toBe('false');

    fireEvent.click(b2);
    expect(b2.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').id).toBe('cefr-panel-B2');

    fireEvent.keyDown(b2, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /C1/ }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /C1/ }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /A1/ }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /A1/ }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /C2/ }).getAttribute('aria-selected')).toBe('true');
  });

  test('IELTS Guide shows explicit ranges, limitations, and Not assessed skills', () => {
    renderApp(['/ielts']);
    for (const range of ['4.0–5.0', '5.5–6.5', '7.0–8.0', '8.5–9.0']) {
      expect(screen.getAllByText(range).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText('Not estimated').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Not assessed').length).toBeGreaterThanOrEqual(4);
    for (const skill of ['Listening', 'Reading', 'Writing', 'Speaking']) {
      expect(screen.getAllByText(skill).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/not an official IELTS score/i)).toBeTruthy();
    expect(screen.getAllByText(/Skill evidence/i).length).toBeGreaterThanOrEqual(1);
  });
});

describe('Regression fixes and home interactions', () => {
  test('only the summary card is sticky and scoring sits outside its sticky container', () => {
    renderApp(['/test']);
    const summary = document.querySelector('.setup-summary');
    const sticky = document.querySelector('.setup-sticky');
    const aside = document.querySelector('.setup-aside');
    const layout = document.querySelector('.setup-layout');
    const support = document.querySelector('.setup-support');
    expect(summary).toBeTruthy();
    expect(sticky).toBeTruthy();
    expect(aside.contains(sticky)).toBe(true);
    expect(sticky.contains(summary)).toBe(true);
    expect(Array.from(sticky.children)).toEqual([summary]);
    expect(sticky.contains(support)).toBe(false);
    expect(sticky.contains(screen.getByRole('heading', { name: 'How scoring works' }))).toBe(false);
    expect(layout.nextElementSibling).toBe(support);
    expect(support.textContent).toMatch(/How scoring works/);
    expect(support.textContent).toMatch(/Running out of time is part of the assessment/);
  });

  test('CEFR bar heights follow real question counts instead of level index', () => {
    const { container } = render(<LevelScale showCounts />);
    const steps = Array.from(container.querySelectorAll('.level-scale__step'));
    const ratios = steps.map((step) => Number(step.style.getPropertyValue('--level-ratio')));
    expect(ratios).toEqual([8 / 9, 8 / 9, 1, 1, 8 / 9, 8 / 9].map((value) => Number(value.toFixed(4))));
    expect(steps.map((step) => step.getAttribute('data-count'))).toEqual(['8', '8', '9', '9', '8', '8']);
    expect(Math.max(...ratios)).toBe(1);
  });

  test('home renders a single primary Start CTA and no developer jargon', () => {
    renderApp(['/']);
    const main = document.getElementById('main-content');
    expect(within(main).getAllByRole('link', { name: /Start English Test/i })).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/localStorage|versioned keys|Vite base paths|SPA fallback|prefers-reduced-motion/i);
  });

  test('draft state promotes exactly one Resume CTA in place of Start', () => {
    saveDraft(makeDraft({ seed: 'resume-only' }));
    renderApp(['/']);
    const main = document.getElementById('main-content');
    expect(within(main).queryAllByRole('link', { name: /Start English Test/i })).toHaveLength(0);
    expect(within(main).getAllByRole('link', { name: /Resume test \(0\/50\)/ })).toHaveLength(1);
    expect(screen.getByText(/unfinished 50-question test with 0 answers saved/i)).toBeTruthy();
  });

  test('About and Settings describe storage and motion in plain language', () => {
    const about = renderApp(['/about']);
    expect(document.body.textContent).not.toMatch(/localStorage|versioned keys|versioned local storage|Vite base paths|SPA fallback/i);
    about.unmount();

    renderApp(['/settings']);
    expect(document.body.textContent).not.toMatch(/versioned local storage|prefers-reduced-motion/i);
  });

  test('home sample question saves an answer, reveals the explanation, and resets', () => {
    renderApp(['/']);
    expect(screen.getByText(/Sample · not in the test/i)).toBeTruthy();
    const show = screen.getByRole('button', { name: 'Show answer' });
    expect(show.disabled).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: /She has been working here since 2019\./ }));
    expect(screen.getByText('Answer saved')).toBeTruthy();
    expect(screen.queryByText('Correct. The answer is A.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show answer' }).disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(screen.getByText('Correct. The answer is A.')).toBeTruthy();
    expect(screen.getByText(/Present perfect continuous/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));
    expect(screen.getByRole('button', { name: 'Show answer' }).disabled).toBe(true);
    expect(screen.queryByText(/Present perfect continuous/i)).toBeNull();
  });

  test('home level explorer supports click and arrow keys; canvas is hero-only', () => {
    const view = renderApp(['/']);
    expect(document.querySelector('.home-hero .hero-canvas')).toBeTruthy();

    const b1 = screen.getByRole('tab', { name: /B1/ });
    expect(b1.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: /C1/ }));
    expect(screen.getByRole('tab', { name: /C1/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /C1/ }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /B2/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /B2/ }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /A1/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toMatch(/A1/);
    view.unmount();

    const testView = renderApp(['/test']);
    expect(document.querySelector('.hero-canvas')).toBeNull();
    expect(document.querySelector('.home-hero')).toBeNull();
    testView.unmount();
  });
});

describe('Settings, theme, motion, timer, and local data', () => {
  test('persists White, Black, and Blue theme, animation, and timer preferences and applies them', () => {
    window.matchMedia = makeMedia({ dark: true });
    renderApp(['/settings']);

    expect(document.documentElement.dataset.themePreference).toBe('white');
    expect(document.documentElement.dataset.theme).toBe('white');
    expect(document.documentElement.dataset.motion).toBe('full');

    const white = screen.getByRole('radio', { name: /^White/ });
    const black = screen.getByRole('radio', { name: /^Black/ });
    const blue = screen.getByRole('radio', { name: /^Blue/ });
    expect(white.checked).toBe(true);
    expect(screen.queryByRole('radio', { name: /^(Light|Sepia|Dark|System)/ })).toBeNull();

    fireEvent.click(black);
    expect(document.documentElement.dataset.theme).toBe('black');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('black');
    expect(black.checked).toBe(true);
    expect(screen.getByText('Theme set to Black.')).toBeTruthy();

    fireEvent.click(blue);
    expect(document.documentElement.dataset.theme).toBe('blue');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('blue');
    expect(blue.checked).toBe(true);
    expect(screen.getByText('Theme set to Blue.')).toBeTruthy();

    fireEvent.click(white);
    expect(document.documentElement.dataset.theme).toBe('white');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('white');
    expect(screen.getByText('Theme set to White.')).toBeTruthy();

    const animations = screen.getByRole('checkbox', { name: /Enable interface animations/i });
    expect(animations.checked).toBe(true);
    fireEvent.click(animations);
    expect(animations.checked).toBe(false);
    expect(document.documentElement.dataset.motion).toBe('reduced');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).animations).toBe(false);
    expect(screen.getByText('Reduced motion enabled.')).toBeTruthy();

    const extended = screen.getByRole('radio', { name: /^Extended/ });
    fireEvent.click(extended);
    expect(extended.checked).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).timerMode).toBe('extended');
    expect(screen.getByText('Timer mode set to Extended.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset settings/i }));
    expect(screen.getByText(/Settings restored to defaults/i)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^White/ }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: /Enable interface animations/i }).checked).toBe(true);
    expect(screen.getByRole('radio', { name: /^Standard/ }).checked).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY))).toEqual(DEFAULT_SETTINGS);
    expect(document.documentElement.dataset.themePreference).toBe('white');
    expect(document.documentElement.dataset.motion).toBe('full');
  });

  test('theme selector offers White, Black, and Blue and persists each choice', () => {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, theme: 'light' }));
    renderApp(['/settings']);
    expect(document.documentElement.dataset.theme).toBe('white');

    // The top-bar selector shows the current visual theme and opens a listbox.
    const trigger = screen.getByRole('button', { name: 'Theme: White. Choose theme' });
    fireEvent.click(trigger);
    const listbox = screen.getByRole('listbox', { name: 'Theme' });
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'White',
      'Black',
      'Blue',
    ]);
    expect(within(listbox).getByRole('option', { name: 'White' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(within(listbox).getByRole('option', { name: 'Black' }));
    expect(document.documentElement.dataset.theme).toBe('black');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('black');
    expect(screen.queryByRole('listbox', { name: 'Theme' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Theme: Black. Choose theme' }));
    fireEvent.click(screen.getByRole('option', { name: 'Blue' }));
    expect(document.documentElement.dataset.theme).toBe('blue');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('blue');

    fireEvent.click(screen.getByRole('button', { name: 'Theme: Blue. Choose theme' }));
    fireEvent.click(screen.getByRole('option', { name: 'White' }));
    expect(document.documentElement.dataset.theme).toBe('white');
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe('white');
  });

  test('legacy stored themes migrate safely to White, Black, or Blue on settings load', () => {
    const cases = [
      ['sepia', 'white'],
      ['daylight', 'white'],
      ['dark', 'black'],
      ['midnight', 'black'],
      ['blue', 'blue'],
    ];
    for (const [stored, expected] of cases) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, theme: stored }));
      const view = renderApp(['/settings']);
      expect(document.documentElement.dataset.theme, `${stored} should resolve to ${expected}`).toBe(expected);
      expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).theme).toBe(expected);
      view.unmount();
    }
  });

  test('clear history from Settings requires confirmation and keeps settings and drafts', async () => {
    saveHistoryEntry(buildResult({ id: 'one' }));
    saveHistoryEntry(buildResult({ id: 'two', seed: 'two' }));
    saveHistoryEntry(buildResult({ id: 'three', seed: 'three' }));
    saveDraft(makeDraft());
    const keepSettings = { theme: 'black', animations: false, timerMode: 'extended' };
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(keepSettings));

    renderApp(['/settings']);
    expect(screen.getByText('3 saved results')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Clear history$/i }));
    const dialog = screen.getByRole('dialog', { name: 'Clear all saved results?' });
    expect(within(dialog).getByText(/permanently delete 3 saved attempts/i)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(loadHistory()).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: /^Clear history$/i }));
    const confirmDialog = screen.getByRole('dialog', { name: 'Clear all saved results?' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Clear history' }));

    await waitFor(() => expect(loadHistory()).toHaveLength(0));
    expect(screen.getByText('Local result history cleared.')).toBeTruthy();
    expect(screen.getByText('0 saved results')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Clear history$/i }).disabled).toBe(true);
    expect(loadDraft()).not.toBeNull();
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY))).toEqual(keepSettings);
  });

  test('timer preference is applied to newly started tests and shown in the submit summary', () => {
    window.localStorage.setItem('lingua:settings:v1', JSON.stringify({
      theme: 'light',
      animations: false,
      timerMode: 'extended',
    }));
    const { router } = renderApp(['/test']);

    expect(screen.getByText('Extended (2×)')).toBeTruthy();
    expect(screen.getByText('42 minutes')).toBeTruthy();
    const versionThree = screen.getByRole('button', { name: /Version 3/ });
    fireEvent.click(versionThree);
    expect(versionThree.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { level: 2, name: 'Version 3' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Start test$/i }));
    return waitFor(() => expect(router.state.location.pathname).toBe('/exam')).then(() => {
      const draft = loadDraft();
      expect(draft).not.toBeNull();
      expect(draft.timerMode).toBe('extended');
      expect(draft.version).toBe(3);
      expect(draft.questions).toHaveLength(50);
      expect(draft.questions[0].timeLimitMs).toBe(40_000);
      expect(draft.questions[16].timeLimitMs).toBe(50_000);
      expect(draft.questions[34].timeLimitMs).toBe(60_000);

      fireEvent.click(screen.getByRole('button', { name: /^Submit exam$/i }));
      const dialog = screen.getByRole('dialog', { name: 'Submit this examination?' });
      expect(within(dialog).getByText(/40 \/ 50 \/ 60 seconds/)).toBeTruthy();
      expect(within(dialog).getByText(/0 of 50 answers are in/i)).toBeTruthy();
    });
  });
});

describe('My Results history', () => {
  test('shows an empty state before any attempt', () => {
    renderApp(['/results']);
    expect(screen.getByText('No saved results yet')).toBeTruthy();
    const main = document.getElementById('main-content');
    const startLink = within(main).getAllByRole('link', { name: /Start English Test/i })
      .find((link) => link.getAttribute('href') === '/test');
    expect(startLink).toBeTruthy();
  });

  test('lists saved attempts and compares two selected records side by side', () => {
    const mixed = buildResult({
      id: 'attempt-a',
      seed: 'mixed',
      submittedAt: '2026-01-10T10:00:00.000Z',
      correct: (question, index) => (index % 2 === 0 ? 'correct' : 'wrong'),
    });
    const perfect = buildResult({
      id: 'attempt-b',
      seed: 'perfect',
      submittedAt: '2026-02-10T10:00:00.000Z',
      correct: () => 'correct',
    });
    saveHistoryEntry(mixed);
    saveHistoryEntry(perfect);

    renderApp(['/results']);
    const countCard = screen.getByText('saved attempts').closest('.results-count-card');
    expect(within(countCard).getByText('2')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Review' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /^Delete record from/ })).toHaveLength(2);

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2);
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    expect(screen.getByText('Ready to compare')).toBeTruthy();
    const table = screen.getByRole('table', { name: /Side-by-side comparison of two attempts/i });
    const accuracyRow = Array.from(table.querySelectorAll('tbody tr'))
      .find((row) => row.textContent.includes('Accuracy'));
    const cells = Array.from(accuracyRow.querySelectorAll('td')).map((cell) => cell.textContent);
    // History is newest first, so Attempt A is the perfect attempt.
    expect(cells[0]).toBe('100.0%');
    expect(cells[1]).toBe('50.0%');

    const ieltsRow = Array.from(table.querySelectorAll('tbody tr'))
      .find((row) => row.textContent.includes('IELTS indicative range'));
    expect(ieltsRow.textContent).toContain('8.5–9.0');

    // A third selection replaces the oldest selection instead of overflowing the comparison.
    expect(screen.getByRole('button', { name: 'Clear selection (2/2)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection (2/2)' }));
    expect(screen.queryByRole('table', { name: /Side-by-side comparison/i })).toBeNull();
  });

  test('deletes one record and clears all history after confirmation', async () => {
    saveHistoryEntry(buildResult({ id: 'keep', seed: 'keep', submittedAt: '2026-01-10T10:00:00.000Z' }));
    saveHistoryEntry(buildResult({ id: 'remove', seed: 'remove', submittedAt: '2026-02-10T10:00:00.000Z' }));
    saveLastResult(loadHistory()[0]);

    renderApp(['/results']);
    fireEvent.click(screen.getAllByRole('button', { name: /^Delete record from/ })[0]);
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete this record?' });
    expect(within(deleteDialog).getByText(/Only this saved attempt will be deleted/i)).toBeTruthy();
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Delete record' }));

    await waitFor(() => expect(loadHistory().map((entry) => entry.id)).toEqual(['keep']));
    expect(screen.queryByRole('dialog', { name: 'Delete this record?' })).toBeNull();
    const countCard = screen.getByText('saved attempt').closest('.results-count-card');
    expect(within(countCard).getByText('1')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Clear all history$/i }));
    const clearDialog = screen.getByRole('dialog', { name: 'Clear all local history?' });
    expect(within(clearDialog).getByText(/delete all 1 saved attempt/i)).toBeTruthy();
    fireEvent.click(within(clearDialog).getByRole('button', { name: 'Clear all' }));

    await waitFor(() => expect(screen.getByText('No saved results yet')).toBeTruthy());
    expect(loadHistory()).toEqual([]);
    expect(loadLastResult()).toBeNull();
  });

  test('review page renders a saved attempt and handles an unknown id', () => {
    const result = buildResult({ id: 'review-me', seed: 'review', correct: () => 'correct' });
    saveHistoryEntry(result);

    const first = renderApp(['/results/review-me']);
    expect(screen.getByRole('heading', { level: 1, name: 'Your English proficiency result' })).toBeTruthy();
    expect(screen.getByText('Estimated CEFR level')).toBeTruthy();
    expect(screen.getByText('Indicative IELTS range')).toBeTruthy();
    expect(screen.getByText('8.5–9.0')).toBeTruthy();
    expect(screen.getByText('Review every answer')).toBeTruthy();
    expect(screen.getByText('Performance by level and category')).toBeTruthy();
    expect(screen.getByText('Strongest and weakest areas')).toBeTruthy();
    expect(screen.getAllByText('Not assessed').length).toBeGreaterThanOrEqual(4);
    first.unmount();

    const second = renderApp(['/results/missing-id']);
    expect(screen.getByText('Result not found')).toBeTruthy();
    expect(second.router.state.location.pathname).toBe('/results/missing-id');
  });
});

describe('Recommendations page', () => {
  test('shows an empty state without a result and a data-driven plan with one', () => {
    const first = renderApp(['/recommendations']);
    expect(screen.getByText('No result to build recommendations from')).toBeTruthy();
    first.unmount();

    const result = buildResult({
      id: 'rec-1',
      seed: 'rec',
      correct: (question, index) => (index % 3 === 0 ? 'wrong' : 'correct'),
    });
    saveHistoryEntry(result);
    saveLastResult(result);

    renderApp(['/recommendations']);
    expect(screen.getByRole('heading', { level: 1, name: 'What to focus on next' })).toBeTruthy();
    expect(screen.getByText('Recommended learning plan')).toBeTruthy();
    expect(screen.getByText('Current estimate')).toBeTruthy();
    expect(screen.getByText('Where the sequence stopped')).toBeTruthy();
    expect(screen.getAllByText(/priority/).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Open full result' }).getAttribute('href')).toBe('/results/rec-1');
  });
});

describe('Exam runner', () => {
  test('starts a test, saves answers, navigates, and submits exactly once', async () => {
    const { router } = renderApp(['/test']);
    fireEvent.click(screen.getByRole('button', { name: /^Start test$/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/exam'));

    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 1 of 50' })).toBeTruthy();
    const draftAfterStart = loadDraft();
    expect(draftAfterStart).not.toBeNull();
    expect(draftAfterStart.status).toBe('in-progress');
    expect(draftAfterStart.questions).toHaveLength(50);
    expect(draftAfterStart.questions[0].deadline).toBeGreaterThan(Date.now() - 1000);

    let radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    fireEvent.click(radios[0]);
    expect(loadDraft().questions[0].selectedIndex).toBe(0);
    expect(loadDraft().questions[0].answered).toBe(true);

    // Changing an answer replaces the saved selection without creating duplicates.
    radios = screen.getAllByRole('radio');
    fireEvent.click(radios[2]);
    expect(screen.getAllByRole('radio')[2].checked).toBe(true);
    expect(screen.getAllByRole('radio')[0].checked).toBe(false);
    expect(loadDraft().questions[0].selectedIndex).toBe(2);
    expect(screen.getByText(/Answer saved/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Next question/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 2 of 50' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Previous/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 1 of 50' })).toBeTruthy();
    expect(screen.getAllByRole('radio')[2].checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Question map/i }));
    const mapDialog = screen.getByRole('dialog', { name: 'Question map' });
    fireEvent.click(within(mapDialog).getByRole('button', { name: /Go to question 5, unanswered/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 5 of 50' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Submit exam$/i }));
    const submitDialog = screen.getByRole('dialog', { name: 'Submit this examination?' });
    expect(within(submitDialog).getByText(/1 of 50 answers are in/i)).toBeTruthy();
    expect(within(submitDialog).getByText('20 / 25 / 30 seconds')).toBeTruthy();
    fireEvent.click(within(submitDialog).getByRole('button', { name: 'Submit exam' }));

    await waitFor(
      () => expect(screen.getByRole('heading', { level: 1, name: 'Your English proficiency result' })).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(router.state.location.pathname).toMatch(/^\/results\//);
    expect(loadDraft()).toBeNull();
    const history = loadHistory();
    expect(history).toHaveLength(1);
    expect(history[0].answered).toBe(1);
    expect(history[0].unanswered).toBe(49);
    expect(history[0].correct + history[0].incorrect).toBe(1);
    expect(loadLastResult().id).toBe(history[0].id);

    // Remounting the exam route after submission must not create a second record.
    clearDraft();
    const snapshot = JSON.stringify(loadHistory());
    await act(async () => {
      await router.navigate('/exam');
    });
    expect(screen.getByText('No active examination')).toBeTruthy();
    expect(JSON.stringify(loadHistory())).toBe(snapshot);
  });

  test('moving to another route mid-test asks for confirmation and keeps the draft', async () => {
    saveDraft(makeDraft({ seed: 'leave-guard' }));
    const { router } = renderApp(['/exam']);
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 1 of 50' })).toBeTruthy();

    await act(async () => {
      router.navigate('/settings').catch(() => {});
    });
    const dialog = await screen.findByRole('dialog', { name: 'Leave this test?' });
    expect(within(dialog).getByText(/answers are saved as a draft/i)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay on test' }));
    expect(router.state.location.pathname).toBe('/exam');
    expect(loadDraft()).not.toBeNull();

    await act(async () => {
      router.navigate('/settings').catch(() => {});
    });
    const secondDialog = await screen.findByRole('dialog', { name: 'Leave this test?' });
    await act(async () => {
      fireEvent.click(within(secondDialog).getByRole('button', { name: 'Leave test' }));
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    expect(screen.getByRole('heading', { level: 1, name: 'Appearance, motion, timer, and local data' })).toBeTruthy();
    expect(loadDraft()).not.toBeNull();
  });

  test('expired question is recorded as unanswered and the exam moves on', async () => {
    saveDraft(makeDraft({
      seed: 'expire-one',
      mutate: (attempt) => {
        const questions = attempt.questions.slice();
        questions[0] = { ...questions[0], deadline: Date.now() - 1000 };
        return { ...attempt, questions };
      },
    }));
    renderApp(['/exam']);

    await waitFor(
      () => expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 2 of 50' })).toBeTruthy(),
    );
    const draft = loadDraft();
    expect(draft.currentIndex).toBe(1);
    expect(draft.questions[0].timedOut).toBe(true);
    expect(draft.questions[0].answered).toBe(false);
    expect(draft.questions[0].selectedIndex).toBeNull();
    expect(draft.questions[1].deadline).toBeGreaterThan(Date.now());
  });

  test('last question expiry auto-submits once and stores one result', async () => {
    saveDraft(makeDraft({
      seed: 'expire-last',
      mutate: (attempt) => {
        const questions = attempt.questions.slice().map((question, index) => {
          if (index === 49) return { ...question, deadline: Date.now() - 1000 };
          return {
            ...question,
            selectedIndex: question.correctIndex,
            answered: true,
            answeredAt: '2026-01-01T00:00:10.000Z',
          };
        });
        return { ...attempt, questions, currentIndex: 49 };
      },
    }));
    const { router } = renderApp(['/exam']);

    await waitFor(
      () => expect(screen.getByRole('heading', { level: 1, name: 'Your English proficiency result' })).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(router.state.location.pathname).toMatch(/^\/results\//);
    const history = loadHistory();
    expect(history).toHaveLength(1);
    expect(history[0].correct).toBe(49);
    expect(history[0].unanswered).toBe(1);
    expect(history[0].overallAccuracy).toBe(1);
    expect(history[0].estimatedLevel).toBe('C2');
    expect(loadDraft()).toBeNull();
    expect(screen.getByText(/A1 mastery|C2 mastery established/i)).toBeTruthy();
  });

  test('shows an empty state when no draft exists', () => {
    renderApp(['/exam']);
    expect(screen.getByRole('heading', { level: 1, name: 'No active examination' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Start a test/i }).getAttribute('href')).toBe('/test');
  });

  test('an unfinished draft survives a remount and restores the current question', async () => {
    saveDraft(makeDraft({
      seed: 'resume-draft',
      mutate: (attempt) => {
        const questions = attempt.questions.slice();
        questions[2] = {
          ...questions[2],
          selectedIndex: 1,
          answered: true,
          answeredAt: '2026-01-01T00:00:05.000Z',
        };
        return { ...attempt, questions, currentIndex: 2 };
      },
    }));
    const first = renderApp(['/exam']);
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 3 of 50' })).toBeTruthy();
    expect(screen.getAllByRole('radio')[1].checked).toBe(true);
    expect(screen.getByText('1 answered')).toBeTruthy();
    first.unmount();

    renderApp(['/exam']);
    expect(screen.getByRole('heading', { level: 1, name: 'Lingua English test, question 3 of 50' })).toBeTruthy();
    expect(screen.getAllByRole('radio')[1].checked).toBe(true);
    expect(loadDraft().questions[2].selectedIndex).toBe(1);
  });
});

describe('Demo login gate', () => {
  test('unauthenticated deep links render only the login page', () => {
    renderApp(['/settings'], { authenticated: false });
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Primary navigation' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Appearance, motion, timer, and local data' })).toBeNull();
    expect(document.querySelector('.login-demo').textContent.replace(/\s+/g, ' ').trim())
      .toBe('Demo login: Username admin | Password 12345');
    expect(window.sessionStorage.getItem(AUTH_SESSION_KEY)).toBeNull();
  });

  test('valid credentials open the originally requested route and keep the session', async () => {
    const { router } = renderApp(['/settings'], { authenticated: false });

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByRole('button', { name: /Signing in/i }).disabled).toBe(true);
    await waitFor(
      () => expect(screen.getByRole('heading', { level: 1, name: 'Appearance, motion, timer, and local data' })).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(router.state.location.pathname).toBe('/settings');
    expect(window.sessionStorage.getItem(AUTH_SESSION_KEY)).toBe('active');
  });

  test('invalid credentials show an error and do not start a session', async () => {
    renderApp(['/'], { authenticated: false });

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(
      () => expect(screen.getByRole('alert').textContent).toMatch(/Incorrect username or password/i),
      { timeout: 3000 },
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeTruthy();
    expect(window.sessionStorage.getItem(AUTH_SESSION_KEY)).toBeNull();
  });

  test('password visibility can be toggled from the keyboard-accessible control', () => {
    renderApp(['/'], { authenticated: false });
    const password = screen.getByLabelText('Password');
    expect(password.type).toBe('password');

    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(password.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' }).getAttribute('aria-pressed')).toBe('true');
  });

  test('logging out clears only the demo session and returns to the login gate', async () => {
    const { router } = renderApp(['/settings']);
    expect(window.sessionStorage.getItem(AUTH_SESSION_KEY)).toBe('active');

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Primary navigation' })).toBeNull();
    expect(window.sessionStorage.getItem(AUTH_SESSION_KEY)).toBeNull();
  });
});
