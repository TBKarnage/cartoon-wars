import React from 'react';
import { HUB_URL } from '../config/appDefaults';
import { DIFFICULTIES, MAX_CAMPAIGN_STAGE, getStageMeta } from '../game/data';
import type { DifficultyId, GameMode, SaveProgress } from '../game/types';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CoinIcon,
  CrownIcon,
  GearIcon,
  HistoryIcon,
  MusicOffIcon,
  MusicOnIcon,
  PlayIcon,
  ShopIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparkStarIcon,
} from './Icons';

export function navigateToHub(): void {
  try {
    const host = window.location.hostname;
    const ref = document.referrer || '';
    const isOnHub = host === 'games.burks.pro' || host.endsWith('.games.burks.pro');
    const cameFromHubRoot =
      isOnHub &&
      (ref === 'https://games.burks.pro/' ||
        ref === 'https://games.burks.pro' ||
        ref.startsWith('https://games.burks.pro/?'));

    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (cameFromHubRoot && window.history.length > 1) {
      if (typeof doc.startViewTransition === 'function') {
        doc.startViewTransition(() => window.history.back());
      } else {
        window.history.back();
      }
      return;
    }

    const target = isOnHub ? '/' : HUB_URL;
    if (typeof doc.startViewTransition === 'function') {
      doc.startViewTransition(() => {
        window.location.assign(target);
      });
    } else {
      window.location.assign(target);
    }
  } catch {
    window.location.assign(HUB_URL);
  }
}

interface TitleScreenProps {
  progress: SaveProgress;
  matchCount: number;
  unlockAllStages: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectStage: (stage: number) => void;
  onStartBattle: (mode: GameMode, stage: number) => void;
  onOpenShop: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  matchCount,
  unlockAllStages,
  soundEnabled,
  musicEnabled,
  onToggleSound,
  onToggleMusic,
  onSelectDifficulty,
  onSelectStage,
  onStartBattle,
  onOpenShop,
  onOpenHistory,
  onOpenSettings,
}) => {
  const maxSelectableStage = unlockAllStages
    ? MAX_CAMPAIGN_STAGE
    : Math.min(MAX_CAMPAIGN_STAGE, progress.highestStageCleared + 1);
  const currentStage = Math.min(maxSelectableStage, Math.max(1, progress.selectedStage));
  const isBossStage = currentStage % 5 === 0;
  const stageMeta = getStageMeta(currentStage);

  return (
    <div className="title-overlay">
      <div className="top-utility-bar">
        <button type="button" className="comic-btn hub-btn" onClick={navigateToHub}>
          ← Hub
        </button>

        <div className="top-utility-right">
          <div className="gold-pill" aria-label={`Gold: ${progress.gold}`}>
            <CoinIcon size={16} />
            <span>{progress.gold.toLocaleString()}</span>
          </div>
          <button
            type="button"
            className="comic-btn icon-only-btn"
            aria-label={musicEnabled ? 'Mute Music' : 'Unmute Music'}
            title={musicEnabled ? 'Music On' : 'Music Off'}
            onClick={onToggleMusic}
          >
            {musicEnabled ? <MusicOnIcon size={18} /> : <MusicOffIcon size={18} />}
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn"
            aria-label={soundEnabled ? 'Mute SFX' : 'Unmute SFX'}
            title={soundEnabled ? 'SFX On' : 'SFX Off'}
            onClick={onToggleSound}
          >
            {soundEnabled ? <SoundOnIcon size={18} /> : <SoundOffIcon size={18} />}
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn"
            aria-label="Settings"
            title="Settings"
            onClick={onOpenSettings}
          >
            <GearIcon size={18} />
          </button>
        </div>
      </div>

      <div className="title-center-card">
        <div className="title-badge-row">
          <span className="tribe-pill bw">B&amp;W TRIBE</span>
          <span className="vs-label">VS</span>
          <span className="tribe-pill color">COLOR TRIBE</span>
        </div>

        <h1 className="game-title">CARTOON WARS</h1>
        <p className="game-subtitle">Defend your sketchbook castle. Aim your bow, summon stick heroes, and crush the Color Tribe!</p>

        {/* Difficulty Selector — always selectable right away */}
        <div className="difficulty-row" role="group" aria-label="Select Difficulty">
          {(['easy', 'normal', 'hard'] as DifficultyId[]).map((diffId) => {
            const d = DIFFICULTIES[diffId];
            const active = progress.difficulty === diffId;
            return (
              <button
                key={diffId}
                type="button"
                className={`diff-pill ${active ? 'active' : ''}`}
                onClick={() => onSelectDifficulty(diffId)}
                title={d.description}
              >
                {d.label}
              </button>
            );
          })}
        </div>
        <div className="difficulty-hint">{DIFFICULTIES[progress.difficulty].description}</div>

        {/* Stage Stepper */}
        <div className="stage-selector-bar">
          <button
            type="button"
            className="comic-btn small-square-btn"
            aria-label="Previous Stage"
            disabled={currentStage <= 1}
            onClick={() => onSelectStage(Math.max(1, currentStage - 1))}
          >
            <ChevronLeftIcon size={18} />
          </button>

          <div className="stage-readout">
            <div className="stage-title-line">
              <span>Stage {currentStage}: {stageMeta.name}</span>
              {isBossStage && (
                <span className="boss-chip">
                  <CrownIcon size={13} /> BOSS
                </span>
              )}
            </div>
            <div className="stage-meta-line">
              {stageMeta.chapterName} • Cleared {progress.highestStageCleared}/{MAX_CAMPAIGN_STAGE}
              {progress.bestEndlessWave > 0 ? ` • Endless W${progress.bestEndlessWave}` : ''}
            </div>
          </div>

          <button
            type="button"
            className="comic-btn small-square-btn"
            aria-label="Next Stage"
            disabled={currentStage >= maxSelectableStage}
            onClick={() => onSelectStage(Math.min(maxSelectableStage, currentStage + 1))}
          >
            <ChevronRightIcon size={18} />
          </button>
        </div>

        {/* Primary Action Buttons */}
        <div className="title-actions">
          <button
            type="button"
            className="comic-btn primary-btn big-play-btn"
            onClick={() => onStartBattle('campaign', currentStage)}
          >
            <PlayIcon size={18} />
            <span>Battle Stage {currentStage}</span>
          </button>

          <div className="title-secondary-row">
            <button
              type="button"
              className="comic-btn accent-btn"
              onClick={() => onStartBattle('endless', 1)}
            >
              <span>Endless Mode</span>
            </button>
            <button
              type="button"
              className="comic-btn shop-btn"
              onClick={onOpenShop}
            >
              <ShopIcon size={17} />
              <span>Upgrade Shop</span>
              {progress.secretUnlocked && !progress.secretTabSeen && (
                <span className="shop-new-dot" title="New secret section unlocked!">
                  <SparkStarIcon size={13} />
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            className="comic-btn history-btn"
            onClick={onOpenHistory}
          >
            <HistoryIcon size={17} />
            <span>Match History</span>
            {matchCount > 0 && <span className="history-count-pill">{matchCount}</span>}
          </button>
        </div>
      </div>
    </div>
  );
};
