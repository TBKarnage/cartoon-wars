import React, { useMemo, useState } from 'react';
import { DIFFICULTIES, PLAYER_UNITS, PLAYER_UNIT_MAP, SPECIAL_POWER_MAP } from '../game/data';
import { MAX_SAVED_MATCHES, getMatchHistoryByteSize } from '../game/storage';
import type { CosmeticThemeId, MatchRecord, PlayerUnitId, SpecialPowerId } from '../game/types';
import { CoinIcon, CrownIcon, GearIcon, HistoryIcon, PlayIcon } from './Icons';
import { navigateToHub } from './TitleScreen';
import { UnitMiniIcon } from './UnitMiniIcon';

type HistoryFilter = 'all' | 'campaign' | 'endless' | 'victory' | 'defeat';

interface MatchHistoryScreenProps {
  records: MatchRecord[];
  themeId: CosmeticThemeId;
  bestEndlessWave: number;
  onClearHistory: () => void;
  onBackToTitle: () => void;
  onOpenSettings: () => void;
}

export function formatMatchDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  if (mins === 0) return `${rem}s`;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

function formatPlayedDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const MatchHistoryScreen: React.FC<MatchHistoryScreenProps> = ({
  records,
  themeId,
  bestEndlessWave,
  onClearHistory,
  onBackToTitle,
  onOpenSettings,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(records[0]?.id ?? null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filter === 'campaign') return r.mode === 'campaign';
      if (filter === 'endless') return r.mode === 'endless';
      if (filter === 'victory') return r.outcome === 'victory';
      if (filter === 'defeat') return r.outcome === 'defeat';
      return true;
    });
  }, [records, filter]);

  const summary = useMemo(() => {
    let wins = 0;
    let totalKills = 0;
    let totalUnits = 0;
    let totalGold = 0;
    for (const r of records) {
      if (r.outcome === 'victory') wins += 1;
      totalKills += r.stats.enemiesDefeated;
      totalUnits += r.stats.unitsProduced;
      totalGold += r.goldEarned;
    }
    const winRate = records.length > 0 ? Math.round((wins / records.length) * 100) : 0;
    const kb = Math.max(0.1, getMatchHistoryByteSize(records) / 1024);
    return { wins, winRate, totalKills, totalUnits, totalGold, kb };
  }, [records]);

  return (
    <div className="shop-screen history-screen">
      <div className="shop-header">
        <div className="shop-header-left">
          <button type="button" className="comic-btn hub-btn" onClick={navigateToHub}>
            ← Hub
          </button>
          <button type="button" className="comic-btn" onClick={onBackToTitle}>
            Title
          </button>
          <h2 className="shop-heading history-heading-inline">
            <HistoryIcon size={20} />
            <span>Match History</span>
          </h2>
        </div>

        <div className="shop-header-right">
          <span className="storage-pill" title="Lightweight localStorage usage">
            {records.length}/{MAX_SAVED_MATCHES} saved • {summary.kb.toFixed(1)} KB
          </span>
          {records.length > 0 &&
            (!confirmClear ? (
              <button type="button" className="comic-btn compact" onClick={() => setConfirmClear(true)}>
                Clear Log
              </button>
            ) : (
              <div className="inline-confirm-group">
                <button
                  type="button"
                  className="comic-btn danger-btn compact"
                  onClick={() => {
                    onClearHistory();
                    setExpandedId(null);
                    setConfirmClear(false);
                  }}
                >
                  Confirm Clear
                </button>
                <button type="button" className="comic-btn compact" onClick={() => setConfirmClear(false)}>
                  Cancel
                </button>
              </div>
            ))}
          <button
            type="button"
            className="comic-btn icon-only-btn"
            aria-label="Settings"
            onClick={onOpenSettings}
          >
            <GearIcon size={18} />
          </button>
        </div>
      </div>

      <div className="shop-tabs" role="tablist" aria-label="Filter Match History">
        {(
          [
            ['all', `All (${records.length})`],
            ['campaign', 'Campaign'],
            ['endless', 'Endless'],
            ['victory', 'Victories'],
            ['defeat', 'Defeats'],
          ] as Array<[HistoryFilter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={`shop-tab-btn ${filter === key ? 'active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="shop-scroll-body">
        {/* Career Summary Strip */}
        <div className="history-summary-grid">
          <div className="history-summary-tile">
            <span className="summary-label">Matches</span>
            <strong>{records.length}</strong>
          </div>
          <div className="history-summary-tile">
            <span className="summary-label">Win Rate</span>
            <strong>{summary.winRate}%</strong>
          </div>
          <div className="history-summary-tile">
            <span className="summary-label">Units Produced</span>
            <strong>{summary.totalUnits.toLocaleString()}</strong>
          </div>
          <div className="history-summary-tile">
            <span className="summary-label">Foes Defeated</span>
            <strong>{summary.totalKills.toLocaleString()}</strong>
          </div>
          <div className="history-summary-tile">
            <span className="summary-label">Best Endless</span>
            <strong>{bestEndlessWave > 0 ? `Wave ${bestEndlessWave}` : '—'}</strong>
          </div>
          <div className="history-summary-tile">
            <span className="summary-label">Gold Earned</span>
            <strong className="gold-inline">
              <CoinIcon size={14} /> {summary.totalGold.toLocaleString()}
            </strong>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="history-empty-card">
            <h3>No Matches Recorded Yet</h3>
            <p>
              {records.length === 0
                ? 'Finish a Campaign stage or Endless run to log your full combat statistics here!'
                : 'No matches match this filter yet.'}
            </p>
            <button type="button" className="comic-btn primary-btn" onClick={onBackToTitle}>
              <PlayIcon size={15} /> Back to Title
            </button>
          </div>
        ) : (
          <div className="history-list">
            {filtered.map((rec) => {
              const isOpen = expandedId === rec.id;
              const accuracy =
                rec.stats.arrowsFired > 0
                  ? Math.round((rec.stats.arrowHits / rec.stats.arrowsFired) * 100)
                  : null;
              const castleHpPct = Math.max(
                0,
                Math.min(100, Math.round((rec.stats.castleHpRemaining / Math.max(1, rec.stats.castleMaxHp)) * 100)),
              );
              const producedEntries = PLAYER_UNITS.map((u) => ({
                id: u.id as PlayerUnitId,
                count: rec.stats.unitsProducedByType[u.id] ?? 0,
              })).filter((item) => item.count > 0);
              const powerEntries = (Object.entries(rec.stats.powersUsedByType) as Array<[SpecialPowerId, number]>).filter(
                ([, count]) => count > 0,
              );

              return (
                <div
                  key={rec.id}
                  className={`history-card ${rec.outcome} ${isOpen ? 'expanded' : ''}`}
                >
                  <button
                    type="button"
                    className="history-card-header"
                    onClick={() => setExpandedId(isOpen ? null : rec.id)}
                    aria-expanded={isOpen}
                  >
                    <div className="history-card-left">
                      <span className={`outcome-badge ${rec.mode === 'endless' ? 'endless' : rec.outcome}`}>
                        {rec.mode === 'endless'
                          ? `ENDLESS W${rec.endlessWave}`
                          : rec.outcome === 'victory'
                            ? 'VICTORY'
                            : 'DEFEAT'}
                      </span>
                      <div className="history-card-title-wrap">
                        <strong>
                          {rec.mode === 'endless'
                            ? `Reached Wave ${rec.endlessWave} • ${rec.stageName}`
                            : `Stage ${rec.stage}: ${rec.stageName}`}
                        </strong>
                        <span className="history-meta-sub">
                          {DIFFICULTIES[rec.difficulty]?.label ?? rec.difficulty} • {formatMatchDuration(rec.elapsedSec)}
                          {rec.playedAt ? ` • ${formatPlayedDate(rec.playedAt)}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="history-card-right">
                      <span className="history-quick-chip">Units: {rec.stats.unitsProduced}</span>
                      <span className="history-quick-chip">Kills: {rec.stats.enemiesDefeated}</span>
                      <span className="history-quick-chip gold">
                        <CoinIcon size={13} /> +{rec.goldEarned.toLocaleString()}
                      </span>
                      <span className="history-expand-chevron">{isOpen ? '▲' : '▼'}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="history-card-details">
                      <div className="match-stats-grid">
                        <div className="match-stat-cell">
                          <span>Units Produced</span>
                          <strong>{rec.stats.unitsProduced}</strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Units Lost</span>
                          <strong>{rec.stats.unitsLost}</strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Enemies Defeated</span>
                          <strong>
                            {rec.stats.enemiesDefeated}
                            {rec.stats.bossesDefeated > 0 && (
                              <em className="boss-inline">
                                {' '}
                                (<CrownIcon size={12} /> {rec.stats.bossesDefeated})
                              </em>
                            )}
                          </strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Total Damage</span>
                          <strong>{rec.stats.damageDealt.toLocaleString()}</strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Healing Done</span>
                          <strong>{rec.stats.healingDone.toLocaleString()}</strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Bow Shots (Acc)</span>
                          <strong>
                            {rec.stats.arrowsFired}
                            {accuracy !== null ? ` (${accuracy}%)` : ''}
                          </strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Skills Used</span>
                          <strong>{rec.stats.powersUsed}</strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Peak Mana / Spent</span>
                          <strong>
                            Lv.{rec.stats.peakManaLevel} • {rec.stats.manaSpent.toLocaleString()}M
                          </strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Castle Remaining</span>
                          <strong>
                            {rec.stats.castleHpRemaining} / {rec.stats.castleMaxHp} ({castleHpPct}%)
                          </strong>
                        </div>
                        <div className="match-stat-cell">
                          <span>Gold Breakdown</span>
                          <strong>
                            {rec.killGold}g kills + {rec.stageBonus + rec.hpBonus + rec.timeBonus}g bonus
                          </strong>
                        </div>
                      </div>

                      {producedEntries.length > 0 && (
                        <div className="history-breakdown-block">
                          <span className="breakdown-title">Units Produced Breakdown</span>
                          <div className="breakdown-chips-row">
                            {producedEntries.map(({ id, count }) => (
                              <span key={id} className="unit-breakdown-chip">
                                <UnitMiniIcon unitId={id} themeId={themeId} width={22} height={20} />
                                <span>{PLAYER_UNIT_MAP[id].shortName}</span>
                                <strong>×{count}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {powerEntries.length > 0 && (
                        <div className="history-breakdown-block">
                          <span className="breakdown-title">Special Skills Used</span>
                          <div className="breakdown-chips-row">
                            {powerEntries.map(([pid, count]) => (
                              <span key={pid} className="skill-breakdown-chip">
                                <span>{SPECIAL_POWER_MAP[pid]?.name ?? pid}</span>
                                <strong>×{count}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
