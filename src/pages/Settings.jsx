import { useState } from 'react';
import { BookOpen, Check, Database, Droplets, Moon, RotateCcw, Settings as SettingsIcon, Sun, Timer, Trash2, Upload, Wand2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { useSettings } from '../settings/SettingsProvider.jsx';
import { TIMER_MODE_INFO, TIMER_MODES } from '../engine/constants.js';
import { clearHistory, loadHistory } from '../services/storageService.js';

const THEME_OPTIONS = [
  { id: 'white', label: 'White', icon: Sun, description: 'Clean white surfaces, dark ink, and a calm blue accent.' },
  { id: 'black', label: 'Black', icon: Moon, description: 'Near-black surfaces, crisp light ink, and a calm blue accent.' },
  { id: 'blue', label: 'Blue', icon: Droplets, description: 'Blue-tinted surfaces, deep navy ink, and a cobalt accent.' },
];

export default function SettingsPage() {
  const { settings, setTheme, setAnimations, setTimerMode, resetSettings } = useSettings();
  const [historyCount, setHistoryCount] = useState(() => loadHistory().length);
  const [clearOpen, setClearOpen] = useState(false);
  const [status, setStatus] = useState('');

  const confirmClear = () => {
    clearHistory();
    setHistoryCount(0);
    setClearOpen(false);
    setStatus('Local result history cleared.');
  };

  const handleReset = () => {
    resetSettings();
    setStatus('Settings restored to defaults: White theme, animations on, standard timer.');
  };

  return (
    <div className="page">
      <PageIntro
        eyebrow="Settings"
        title="Appearance, motion, timer, and local data"
        description="Preferences are saved on this device and apply immediately."
      />

      <div className="container page-sections settings-layout">
        {status ? <InlineNotice tone="info">{status}</InlineNotice> : null}

        <Card>
          <CardHeader icon={Wand2} title="Appearance" description="Choose White, Black, or Blue. Your choice is saved on this device and applies to every page." />
          <fieldset className="settings-fieldset">
            <legend className="sr-only">Theme preference</legend>
            <div className="settings-option-grid">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const checked = settings.theme === option.id;
                return (
                  <label className={`settings-option ${checked ? 'settings-option--active' : ''}`.trim()} key={option.id}>
                    <input
                      type="radio"
                      name="theme-preference"
                      value={option.id}
                      checked={checked}
                      onChange={() => { setTheme(option.id); setStatus(`Theme set to ${option.label}.`); }}
                    />
                    <span className="settings-option__icon" aria-hidden="true"><Icon size={20} /></span>
                    <span className="settings-option__body">
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                    {checked ? <Check size={18} className="settings-option__check" aria-hidden="true" /> : null}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </Card>

        <Card>
          <CardHeader icon={SettingsIcon} title="Motion" description="Control interface animation independently of system settings." />
          <label className="settings-switch">
            <input
              type="checkbox"
              checked={settings.animations}
              onChange={(event) => {
                setAnimations(event.target.checked);
                setStatus(event.target.checked ? 'Animations enabled.' : 'Reduced motion enabled.');
              }}
            />
            <span className="settings-switch__track" aria-hidden="true"><span /></span>
            <span className="settings-switch__text">
              <strong>Enable interface animations</strong>
              <small>Lightweight fades, hover transitions, progress bars, chart fills, and menu motion. If your device asks for reduced motion, animations turn off automatically.</small>
            </span>
          </label>
          <p className="settings-note">Current motion preference: <Badge tone={settings.animations ? 'success' : 'soft'}>{settings.animations ? 'Full (unless system requests reduced motion)' : 'Reduced'}</Badge></p>
        </Card>

        <Card>
          <CardHeader icon={Timer} title="Timer preference" description="Applies to newly started tests. Standard per-question timing remains the default." />
          <fieldset className="settings-fieldset">
            <legend className="sr-only">Timer mode</legend>
            <div className="settings-option-grid settings-option-grid--two">
              {TIMER_MODES.map((mode) => {
                const info = TIMER_MODE_INFO[mode];
                const checked = settings.timerMode === mode;
                return (
                  <label className={`settings-option ${checked ? 'settings-option--active' : ''}`.trim()} key={mode}>
                    <input
                      type="radio"
                      name="timer-mode"
                      value={mode}
                      checked={checked}
                      onChange={() => { setTimerMode(mode); setStatus(`Timer mode set to ${info.label}.`); }}
                    />
                    <span className="settings-option__body">
                      <strong>{info.label}{mode === 'standard' ? ' (default)' : ''}</strong>
                      <small>{info.description}</small>
                    </span>
                    {checked ? <Check size={18} className="settings-option__check" aria-hidden="true" /> : null}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <p className="settings-note">Changing the timer mode does not alter an attempt already in progress.</p>
        </Card>

        <Card>
          <CardHeader icon={BookOpen} title="Learning materials" description="Browse the public PDF and video library, or open the admin page to stage and publish changes with a fine-grained GitHub token." />
          <div className="settings-data-row">
            <div>
              <strong>Study library and publishing</strong>
              <p>The public library is available to every signed-in visitor. Admin publishing requires a repository token pasted at runtime and kept only in memory.</p>
            </div>
            <div className="button-row">
              <Button to="/materials" variant="secondary">
                <BookOpen size={17} aria-hidden="true" />
                Open materials
              </Button>
              <Button to="/admin" variant="ghost">
                <Upload size={17} aria-hidden="true" />
                Admin publishing
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Database} title="Local data" description="Lingua stores results, drafts, and settings only in this browser." />
          <div className="settings-data-row">
            <div>
              <strong>{historyCount} saved result{historyCount === 1 ? '' : 's'}</strong>
              <p>Clearing history removes saved attempts and the latest-result shortcut. Settings and an unfinished draft stay intact.</p>
            </div>
            <Button variant="danger" onClick={() => setClearOpen(true)} disabled={historyCount === 0}>
              <Trash2 size={17} aria-hidden="true" />
              Clear history
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={RotateCcw} title="Reset preferences" description="Restore the default theme, animation, and timer settings." />
          <div className="settings-data-row">
            <div>
              <strong>Default settings</strong>
              <p>White theme, interface animations enabled, standard 20/25/30-second per-question timer.</p>
            </div>
            <Button variant="secondary" onClick={handleReset}>
              <RotateCcw size={17} aria-hidden="true" />
              Reset settings
            </Button>
          </div>
        </Card>

        <Modal
          open={clearOpen}
          onClose={() => setClearOpen(false)}
          title="Clear all saved results?"
          description={`This will permanently delete ${historyCount} saved attempt${historyCount === 1 ? '' : 's'} from this browser.`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setClearOpen(false)}>Cancel</Button>
              <Button variant="danger" onClick={confirmClear}>Clear history</Button>
            </>
          }
        >
          <p>This cannot be undone. Settings, the selected theme, and an unfinished test draft are not affected.</p>
        </Modal>
      </div>
    </div>
  );
}
