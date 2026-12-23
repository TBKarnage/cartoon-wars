import React, { useMemo, useState } from 'react';
import { APP_VERSION, GAME_NAME, type AppSettings } from '../config/appDefaults';
import { decodeSaveBackup, encodeSaveBackup } from '../game/storage';
import type { FeedbackReport, SaveProgress } from '../game/types';
import {
  BookIcon,
  BugIcon,
  BulbIcon,
  CloseIcon,
  GearIcon,
  LockIcon,
  MicIcon,
  MusicOffIcon,
  MusicOnIcon,
  SoundOffIcon,
  SoundOnIcon,
} from './Icons';

type SettingsTab = 'general' | 'guide' | 'feedback' | 'parent';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  progress: SaveProgress;
  reports: FeedbackReport[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportProgress: (next: SaveProgress) => void;
  onResetProgress: () => void;
  onSubmitReport: (report: Omit<FeedbackReport, 'id' | 'createdAt' | 'deliveryStatus'>) => Promise<void>;
  onClearReports: () => void;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

const BUG_SYMPTOMS = [
  { id: 'stuck', label: 'Frozen or Stuck', icon: 'freeze' },
  { id: 'button', label: 'Button Did Not Work', icon: 'tap' },
  { id: 'visual', label: 'Looks Weird / Cut Off', icon: 'eye' },
  { id: 'sound', label: 'Sound Problem', icon: 'sound' },
] as const;

const BUG_ACTIVITIES = [
  'Playing a Battle',
  'Aiming the Castle Bow',
  'Using Upgrade Shop',
  'On Title Screen',
] as const;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  progress,
  reports,
  onClose,
  onUpdateSettings,
  onImportProgress,
  onResetProgress,
  onSubmitReport,
  onClearReports,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');

  // Backup / Restore & Reset state
  const [importCode, setImportCode] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [resetConfirmStep, setResetConfirmStep] = useState<0 | 1>(0);

  // Kid Bugs & Ideas state
  const [feedbackMode, setFeedbackMode] = useState<'bug' | 'idea'>('bug');
  const [bugSymptom, setBugSymptom] = useState<string>(BUG_SYMPTOMS[0].label);
  const [bugActivity, setBugActivity] = useState<string>(BUG_ACTIVITIES[0]);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackSentMsg, setFeedbackSentMsg] = useState('');
  const [listening, setListening] = useState(false);

  // Parent PIN state
  const [pinInput, setPinInput] = useState('');
  const [parentUnlocked, setParentUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [webhookDraft, setWebhookDraft] = useState(settings.parentWebhookUrl);
  const [emailDraft, setEmailDraft] = useState(settings.parentEmail);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [parentSavedMsg, setParentSavedMsg] = useState('');

  const backupCode = useMemo(() => encodeSaveBackup(progress), [progress]);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  if (!open) return null;

  const handleCopyBackup = async () => {
    try {
      await navigator.clipboard.writeText(backupCode);
      setBackupMsg('Save code copied!');
    } catch {
      setBackupMsg('Select and copy the code box above.');
    }
  };

  const handleImport = () => {
    const decoded = decodeSaveBackup(importCode);
    if (!decoded) {
      setBackupMsg('That save code did not look valid. Please double-check and try again.');
      return;
    }
    onImportProgress(decoded);
    setImportCode('');
    setBackupMsg('Save progress restored!');
  };

  const handleVoiceInput = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor || listening) return;
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript ?? '';
        if (text) {
          setFeedbackNote((prev) => (prev ? `${prev} ${text}` : text));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSendFeedback = async () => {
    const cleanNote = feedbackNote.trim();
    if (feedbackMode === 'idea' && !cleanNote) {
      setFeedbackSentMsg('Type or speak your idea first!');
      return;
    }
    await onSubmitReport({
      kind: feedbackMode,
      category: feedbackMode === 'bug' ? bugSymptom : 'New Idea',
      activity: feedbackMode === 'bug' ? bugActivity : undefined,
      note: cleanNote || '(No extra note)',
    });
    setFeedbackNote('');
    setFeedbackSentMsg(
      feedbackMode === 'bug'
        ? 'Thanks! Your bug report was saved to the inbox.'
        : 'Awesome! Your idea was saved to the inbox.',
    );
  };

  const handleUnlockParent = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === settings.parentPin) {
      setParentUnlocked(true);
      setPinError('');
      setPinInput('');
      setWebhookDraft(settings.parentWebhookUrl);
      setEmailDraft(settings.parentEmail);
    } else {
      setPinError('Incorrect PIN.');
    }
  };

  const handleSaveParentPrefs = () => {
    const patch: Partial<AppSettings> = {
      parentWebhookUrl: webhookDraft.trim(),
      parentEmail: emailDraft.trim(),
    };
    if (newPinDraft.trim().length >= 4) {
      patch.parentPin = newPinDraft.trim();
      setNewPinDraft('');
    }
    onUpdateSettings(patch);
    setParentSavedMsg('Parent settings saved!');
  };

  return (
    <div className="settings-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="settings-modal">
        <div className="settings-header">
          <div className="settings-title-inline">
            <GearIcon size={20} />
            <h2>Settings</h2>
          </div>
          <button type="button" className="comic-btn icon-only-btn compact" aria-label="Close Settings" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="settings-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'general'}
            className={`settings-tab-btn ${tab === 'general' ? 'active' : ''}`}
            onClick={() => setTab('general')}
          >
            <GearIcon size={15} /> General
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'guide'}
            className={`settings-tab-btn ${tab === 'guide' ? 'active' : ''}`}
            onClick={() => setTab('guide')}
          >
            <BookIcon size={15} /> How to Play
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'feedback'}
            className={`settings-tab-btn ${tab === 'feedback' ? 'active' : ''}`}
            onClick={() => setTab('feedback')}
          >
            <BulbIcon size={15} /> Bugs &amp; Ideas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'parent'}
            className={`settings-tab-btn ${tab === 'parent' ? 'active' : ''}`}
            onClick={() => setTab('parent')}
          >
            <LockIcon size={14} /> Parents
          </button>
        </div>

        <div className="settings-body">
          {tab === 'general' && (
            <div className="settings-section-stack">
              <div className="settings-box row-between">
                <div>
                  <strong>Sound Effects (SFX)</strong>
                  <div className="settings-hint">Custom bows, sword clashes, ninja crits, golem slams, and fanfares.</div>
                </div>
                <button
                  type="button"
                  className={`comic-btn ${settings.soundEnabled ? 'primary-btn' : ''}`}
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                >
                  {settings.soundEnabled ? <SoundOnIcon size={16} /> : <SoundOffIcon size={16} />}
                  <span>{settings.soundEnabled ? 'SFX On' : 'SFX Off'}</span>
                </button>
              </div>

              <div className="settings-box row-between">
                <div>
                  <strong>Background Music (BGM)</strong>
                  <div className="settings-hint">4 chapter genres (Meadow, Canyon, Frostpeak, Volcanic) + Boss music!</div>
                </div>
                <button
                  type="button"
                  className={`comic-btn ${settings.musicEnabled ? 'primary-btn' : ''}`}
                  onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                >
                  {settings.musicEnabled ? <MusicOnIcon size={16} /> : <MusicOffIcon size={16} />}
                  <span>{settings.musicEnabled ? 'Music On' : 'Music Off'}</span>
                </button>
              </div>

              <div className="settings-box row-between">
                <div>
                  <strong>Quick Mute All</strong>
                  <div className="settings-hint">Silence or restore both music and sound effects together.</div>
                </div>
                <button
                  type="button"
                  className="comic-btn"
                  onClick={() => {
                    const anyOn = settings.soundEnabled || settings.musicEnabled;
                    onUpdateSettings({ soundEnabled: !anyOn, musicEnabled: !anyOn });
                  }}
                >
                  {settings.soundEnabled || settings.musicEnabled ? 'Mute All' : 'Unmute All'}
                </button>
              </div>

              <div className="settings-box">
                <strong>Save Backup &amp; Restore</strong>
                <div className="settings-hint">Copy your save code to move progress to another device, or paste one below.</div>
                <div className="backup-row">
                  <input type="text" readOnly value={backupCode} className="comic-input" aria-label="Save Backup Code" />
                  <button type="button" className="comic-btn" onClick={handleCopyBackup}>
                    Copy
                  </button>
                </div>
                <div className="backup-row">
                  <input
                    type="text"
                    value={importCode}
                    onChange={(e) => setImportCode(e.target.value)}
                    placeholder="Paste save code here..."
                    className="comic-input"
                    aria-label="Restore Save Code"
                  />
                  <button type="button" className="comic-btn accent-btn" onClick={handleImport}>
                    Restore
                  </button>
                </div>
                {backupMsg && <div className="status-note">{backupMsg}</div>}
              </div>

              <div className="settings-box danger-box">
                <strong>Start Over / Reset Progress</strong>
                <div className="settings-hint">Resets Gold, stage unlocks, upgrades, and themes back to Stage 1.</div>
                {resetConfirmStep === 0 ? (
                  <button
                    type="button"
                    className="comic-btn danger-btn"
                    onClick={() => setResetConfirmStep(1)}
                  >
                    Reset Save Data
                  </button>
                ) : (
                  <div className="confirm-reset-row">
                    <span>Are you sure? This cannot be undone!</span>
                    <button
                      type="button"
                      className="comic-btn danger-btn"
                      onClick={() => {
                        onResetProgress();
                        setResetConfirmStep(0);
                        setBackupMsg('Save data reset to Stage 1.');
                      }}
                    >
                      Yes, Reset Everything
                    </button>
                    <button type="button" className="comic-btn" onClick={() => setResetConfirmStep(0)}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'guide' && (
            <div className="guide-content">
              <div className="guide-card">
                <h3>Goal of the Game</h3>
                <p>
                  Lead the <strong>Black-and-White Tribe</strong> across <strong>20 unique comic-book stages</strong> (4
                  chapters with distinct music genres and giant Bosses every 5th stage) or survive waves in{' '}
                  <strong>Endless Mode</strong>! Only your marching stick heroes can smash the Enemy Castle.
                </p>
              </div>

              <div className="guide-card">
                <h3>Controls (iPad, Phone &amp; Desktop)</h3>
                <ul>
                  <li>
                    <strong>Castle Bow Turret:</strong> Tap and drag on the battlefield to aim the dotted arrow arc directly
                    onto the crosshair, then release to shoot! Bow arrows defend against enemy troops and bounce harmlessly
                    off the enemy castle walls.
                  </li>
                  <li>
                    <strong>Camera Panning:</strong> Drag or tap the <strong>Mini-map</strong> at the top, tap the left/right
                    side arrows, toggle <strong>Auto</strong> to follow the frontline, or press <code>A</code>/<code>D</code> or
                    Left/Right arrow keys.
                  </li>
                  <li>
                    <strong>Summon Heroes:</strong> Tap unit cards at the bottom dock (or press keys <code>1</code>–<code>8</code>).
                  </li>
                </ul>
              </div>

              <div className="guide-card">
                <h3>Mana, Upgrades &amp; Meteor Ultimate</h3>
                <ul>
                  <li>
                    <strong>Mana Upgrade (Bottom-Left):</strong> Upgrade your Mana Level up to Lv. 8 during a match for faster
                    mana regen and a larger pool.
                  </li>
                  <li>
                    <strong>Meteor Strike (ULTIMATE):</strong> Unlocked once you reach <strong>Max Mana Level (Lv. 8)</strong>{' '}
                    and fill your Mana bar to <strong>100%</strong>. Casting drains your full mana bar for a devastating meteor
                    barrage!
                  </li>
                  <li>
                    <strong>Tactical Powers &amp; Arrows:</strong> Unlock <em>Piercing Bolts</em>, <em>Fire Arrows</em>,{' '}
                    <em>Freeze Wave</em>, and <em>Battle Cry</em> in the Upgrade Shop.
                  </li>
                </ul>
              </div>

              <div className="guide-card">
                <h3>Helpful Tips</h3>
                <ul>
                  <li>Put <strong>Shield Knights</strong> in front to soak hits while <strong>Archers</strong> and <strong>Mages</strong> deal safe damage behind them.</li>
                  <li>Snipe <strong>Orange Bombers</strong> with your castle bow before they reach your frontline!</li>
                  <li>Upgrade Mana Level early in tough stages to summon Giant Mechs or charge the Meteor Ultimate.</li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'feedback' && (
            <div className="settings-section-stack">
              <div className="feedback-mode-row">
                <button
                  type="button"
                  className={`comic-btn ${feedbackMode === 'bug' ? 'primary-btn' : ''}`}
                  onClick={() => {
                    setFeedbackMode('bug');
                    setFeedbackSentMsg('');
                  }}
                >
                  <BugIcon size={16} /> Report a Bug
                </button>
                <button
                  type="button"
                  className={`comic-btn ${feedbackMode === 'idea' ? 'primary-btn' : ''}`}
                  onClick={() => {
                    setFeedbackMode('idea');
                    setFeedbackSentMsg('');
                  }}
                >
                  <BulbIcon size={16} /> Share an Idea
                </button>
              </div>

              {feedbackMode === 'bug' ? (
                <div className="settings-box">
                  <strong>1. What went wrong?</strong>
                  <div className="kid-choice-grid">
                    {BUG_SYMPTOMS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`kid-choice-card ${bugSymptom === item.label ? 'selected' : ''}`}
                        onClick={() => setBugSymptom(item.label)}
                      >
                        <BugIcon size={16} />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>

                  <strong style={{ marginTop: 10, display: 'block' }}>2. What were you doing right before?</strong>
                  <div className="kid-choice-grid">
                    {BUG_ACTIVITIES.map((act) => (
                      <button
                        key={act}
                        type="button"
                        className={`kid-choice-card ${bugActivity === act ? 'selected' : ''}`}
                        onClick={() => setBugActivity(act)}
                      >
                        <span>{act}</span>
                      </button>
                    ))}
                  </div>

                  <strong style={{ marginTop: 10, display: 'block' }}>3. Tell us more (optional):</strong>
                  <div className="note-input-row">
                    <textarea
                      className="comic-textarea"
                      rows={2}
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="Write or tap the microphone to describe what happened..."
                    />
                    {speechSupported && (
                      <button
                        type="button"
                        className={`comic-btn ${listening ? 'accent-btn' : ''}`}
                        onClick={handleVoiceInput}
                        title="Voice to Text"
                      >
                        <MicIcon size={16} />
                        <span>{listening ? 'Listening...' : 'Speak'}</span>
                      </button>
                    )}
                  </div>
                  <button type="button" className="comic-btn primary-btn" onClick={handleSendFeedback}>
                    Send Bug Report
                  </button>
                </div>
              ) : (
                <div className="settings-box">
                  <strong>Share a Game Idea or Suggestion!</strong>
                  <div className="settings-hint">Want a new stick-figure hero, boss, power, or theme? Tell us!</div>
                  <div className="note-input-row">
                    <textarea
                      className="comic-textarea"
                      rows={3}
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="My idea for Cartoon Wars..."
                    />
                    {speechSupported && (
                      <button
                        type="button"
                        className={`comic-btn ${listening ? 'accent-btn' : ''}`}
                        onClick={handleVoiceInput}
                        title="Voice to Text"
                      >
                        <MicIcon size={16} />
                        <span>{listening ? 'Listening...' : 'Speak'}</span>
                      </button>
                    )}
                  </div>
                  <button type="button" className="comic-btn primary-btn" onClick={handleSendFeedback}>
                    Submit Idea
                  </button>
                </div>
              )}

              {feedbackSentMsg && <div className="status-note">{feedbackSentMsg}</div>}
            </div>
          )}

          {tab === 'parent' && (
            <div className="settings-section-stack">
              {!parentUnlocked ? (
                <form className="settings-box pin-gate-box" onSubmit={handleUnlockParent}>
                  <strong>Parent Area</strong>
                  <div className="settings-hint">Enter the parent PIN to manage reports, webhooks, and unlock toggles.</div>
                  <div className="backup-row">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter PIN"
                      className="comic-input"
                      aria-label="Parent PIN"
                    />
                    <button type="submit" className="comic-btn primary-btn">
                      Unlock
                    </button>
                  </div>
                  {pinError && <div className="error-note">{pinError}</div>}
                </form>
              ) : (
                <>
                  <div className="settings-box">
                    <strong>Parent Gameplay Toggles</strong>
                    <label className="toggle-line">
                      <input
                        type="checkbox"
                        checked={settings.unlockAllStages}
                        onChange={(e) => onUpdateSettings({ unlockAllStages: e.target.checked })}
                      />
                      <span>Allow picking any Campaign Stage (1–20) right away</span>
                    </label>
                    <label className="toggle-line">
                      <input
                        type="checkbox"
                        checked={settings.unlockAllCosmetics}
                        onChange={(e) => onUpdateSettings({ unlockAllCosmetics: e.target.checked })}
                      />
                      <span>Unlock all Cosmetic Themes for free</span>
                    </label>
                  </div>

                  <div className="settings-box">
                    <strong>Notifications &amp; Parent PIN</strong>
                    <label className="field-label">
                      <span>Parent Webhook URL (Telegram / Discord / Custom)</span>
                      <input
                        type="url"
                        value={webhookDraft}
                        onChange={(e) => setWebhookDraft(e.target.value)}
                        placeholder="https://..."
                        className="comic-input"
                      />
                    </label>
                    <label className="field-label">
                      <span>Parent Email</span>
                      <input
                        type="email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        placeholder="parent@example.com"
                        className="comic-input"
                      />
                    </label>
                    <label className="field-label">
                      <span>Change Parent PIN (min 4 digits)</span>
                      <input
                        type="password"
                        inputMode="numeric"
                        value={newPinDraft}
                        onChange={(e) => setNewPinDraft(e.target.value)}
                        placeholder="Leave blank to keep current PIN"
                        className="comic-input"
                      />
                    </label>
                    <button type="button" className="comic-btn primary-btn" onClick={handleSaveParentPrefs}>
                      Save Parent Settings
                    </button>
                    {parentSavedMsg && <div className="status-note">{parentSavedMsg}</div>}
                  </div>

                  <div className="settings-box">
                    <div className="row-between">
                      <strong>Saved Bugs &amp; Ideas Inbox ({reports.length})</strong>
                      {reports.length > 0 && (
                        <button type="button" className="comic-btn danger-btn compact" onClick={onClearReports}>
                          Clear All
                        </button>
                      )}
                    </div>
                    {reports.length === 0 ? (
                      <div className="settings-hint">No reports yet.</div>
                    ) : (
                      <div className="inbox-list">
                        {reports.map((r) => (
                          <div key={r.id} className="inbox-item">
                            <div className="inbox-item-head">
                              <span className={`inbox-badge ${r.kind}`}>{r.kind.toUpperCase()}</span>
                              <strong>{r.category}</strong>
                              <span className="inbox-date">{new Date(r.createdAt).toLocaleString()}</span>
                            </div>
                            {r.activity && <div className="settings-hint">Doing: {r.activity}</div>}
                            <div className="inbox-note">{r.note}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="settings-footer">
          <span>{GAME_NAME} v{APP_VERSION}</span>
        </div>
      </div>
    </div>
  );
};
