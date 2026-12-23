import React, { useEffect, useState } from 'react';
import {
  ARROW_TYPES,
  BASE_UPGRADE_CAP,
  COSMETIC_THEMES,
  PLAYER_UNITS,
  SECRET_UPGRADE_CAP,
  SPECIAL_POWERS,
  getBaseManaRegen,
  getBowDamage,
  getBowReloadSec,
  getMaxManaPool,
  getPlayerCastleMaxHp,
  getUnitStatMultiplier,
  getUpgradeCost,
} from '../game/data';
import type {
  ArrowTypeId,
  CosmeticThemeId,
  PlayerUnitId,
  SaveProgress,
  SpecialPowerId,
} from '../game/types';
import {
  AegisIcon,
  CoinIcon,
  CryIcon,
  FreezeIcon,
  GearIcon,
  LightningIcon,
  LockIcon,
  MeteorIcon,
  PlayIcon,
  SparkStarIcon,
  TimeWarpIcon,
} from './Icons';
import { navigateToHub } from './TitleScreen';
import { ThemePreviewCanvas, UnitMiniIcon } from './UnitMiniIcon';

type ShopTab = 'castle' | 'units' | 'powers' | 'themes' | 'secret';

interface UpgradeShopProps {
  progress: SaveProgress;
  unlockAllCosmetics: boolean;
  onUpgradeCastle: (maxLevel?: number) => void;
  onUpgradeMana: (maxLevel?: number) => void;
  onUpgradeBowDmg: (maxLevel?: number) => void;
  onUpgradeBowReload: (maxLevel?: number) => void;
  onUnlockUnit: (id: PlayerUnitId) => void;
  onUpgradeUnit: (id: PlayerUnitId, maxLevel?: number) => void;
  onUnlockOrSelectArrow: (id: ArrowTypeId) => void;
  onUnlockPower: (id: SpecialPowerId) => void;
  onUnlockOrSelectTheme: (id: CosmeticThemeId) => void;
  onPreviewTheme: (id: CosmeticThemeId | null) => void;
  onMarkSecretTabSeen: () => void;
  onBackToTitle: () => void;
  onStartNextBattle: () => void;
  onOpenSettings: () => void;
}

function getPowerIcon(id: SpecialPowerId) {
  switch (id) {
    case 'meteor':
      return MeteorIcon;
    case 'freeze':
      return FreezeIcon;
    case 'battle_cry':
      return CryIcon;
    case 'lightning_storm':
      return LightningIcon;
    case 'time_warp':
      return TimeWarpIcon;
    case 'titan_aegis':
      return AegisIcon;
  }
}

export const UpgradeShop: React.FC<UpgradeShopProps> = ({
  progress,
  unlockAllCosmetics,
  onUpgradeCastle,
  onUpgradeMana,
  onUpgradeBowDmg,
  onUpgradeBowReload,
  onUnlockUnit,
  onUpgradeUnit,
  onUnlockOrSelectArrow,
  onUnlockPower,
  onUnlockOrSelectTheme,
  onPreviewTheme,
  onMarkSecretTabSeen,
  onBackToTitle,
  onStartNextBattle,
  onOpenSettings,
}) => {
  const isFirstSecretReveal = progress.secretUnlocked && !progress.secretTabSeen;
  const [tab, setTab] = useState<ShopTab>(() => (isFirstSecretReveal ? 'secret' : 'units'));
  const [showFirstRevealBanner] = useState<boolean>(isFirstSecretReveal);
  const [previewThemeId, setPreviewThemeId] = useState<CosmeticThemeId>(progress.selectedTheme);

  useEffect(() => {
    if (progress.secretUnlocked && !progress.secretTabSeen) {
      setTab('secret');
      onMarkSecretTabSeen();
    }
  }, [progress.secretUnlocked, progress.secretTabSeen, onMarkSecretTabSeen]);

  const castleCost = getUpgradeCost(65, progress.castleHpLevel);
  const manaCost = getUpgradeCost(75, progress.manaEconLevel);
  const bowDmgCost = getUpgradeCost(60, progress.bowDamageLevel);
  const bowReloadCost = getUpgradeCost(70, progress.bowReloadLevel);

  const regularPowers = SPECIAL_POWERS.filter((p) => !p.secretOnly);
  const secretPowers = SPECIAL_POWERS.filter((p) => p.secretOnly);

  const handleSelectPreview = (id: CosmeticThemeId) => {
    setPreviewThemeId(id);
    onPreviewTheme(id);
  };

  const tabs: Array<[ShopTab, string]> = [
    ['units', 'Units (1–8)'],
    ['castle', 'Castle & Bow'],
    ['powers', 'Powers'],
    ['themes', 'Themes'],
  ];
  if (progress.secretUnlocked) {
    tabs.push(['secret', 'Overdrive Vault']);
  }

  return (
    <div className="shop-screen">
      <div className="shop-header">
        <div className="shop-header-left">
          <button type="button" className="comic-btn hub-btn" onClick={navigateToHub}>
            ← Hub
          </button>
          <button
            type="button"
            className="comic-btn"
            onClick={() => {
              onPreviewTheme(null);
              onBackToTitle();
            }}
          >
            Title
          </button>
          <h2 className="shop-heading">Upgrade Shop</h2>
        </div>

        <div className="shop-header-right">
          <div className="gold-pill">
            <CoinIcon size={16} />
            <span>{progress.gold.toLocaleString()}</span>
          </div>
          <button
            type="button"
            className="comic-btn primary-btn"
            onClick={() => {
              onPreviewTheme(null);
              onStartNextBattle();
            }}
          >
            <PlayIcon size={15} />
            <span>Battle Stg {progress.selectedStage}</span>
          </button>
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

      <div className="shop-tabs" role="tablist">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`shop-tab-btn ${key === 'secret' ? 'secret-tab-btn' : ''} ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {key === 'secret' && <SparkStarIcon size={14} />}
            <span>{label}</span>
            {key === 'secret' && showFirstRevealBanner && <span className="new-tab-pill">NEW!</span>}
          </button>
        ))}
      </div>

      <div className="shop-scroll-body">
        {tab === 'units' && (
          <div className="shop-grid">
            {PLAYER_UNITS.map((u) => {
              const unlocked = progress.unlockedUnits.includes(u.id);
              const lv = progress.unitLevels[u.id] ?? 1;
              const mult = getUnitStatMultiplier(lv);
              const upCost = getUpgradeCost(45 + u.tier * 18, lv);
              const canAfford = progress.gold >= (unlocked ? upCost : u.unlockCost);
              const atBaseCap = lv >= BASE_UPGRADE_CAP;

              return (
                <div key={u.id} className={`shop-card ${unlocked ? '' : 'locked-card'}`}>
                  <div className="shop-card-top">
                    <div className="unit-thumb-box">
                      <UnitMiniIcon unitId={u.id} themeId={progress.selectedTheme} width={52} height={48} />
                    </div>
                    <div className="shop-card-info">
                      <div className="shop-card-title-row">
                        <strong>{u.name}</strong>
                        <span className="tier-badge">T{u.tier}</span>
                      </div>
                      <div className="shop-card-desc">{u.role}</div>
                      <div className="shop-stat-chips">
                        <span>Mana {u.manaCost}</span>
                        <span>HP {Math.round(u.hp * mult)}</span>
                        {u.healAmount ? (
                          <span>Heal +{Math.round(u.healAmount * mult)}</span>
                        ) : (
                          <span>DMG {Math.round(u.damage * mult)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shop-card-footer">
                    <span className="level-tag">
                      {unlocked
                        ? `Lv.${lv}${lv >= SECRET_UPGRADE_CAP ? ' MAX' : atBaseCap ? (progress.secretUnlocked ? ' (Vault)' : ' MAX') : ' (+15%/lv)'}`
                        : 'Locked'}
                    </span>
                    {unlocked ? (
                      atBaseCap && progress.secretUnlocked ? (
                        <button
                          type="button"
                          className="comic-btn accent-btn buy-btn"
                          onClick={() => setTab('secret')}
                        >
                          <SparkStarIcon size={13} /> Vault
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="comic-btn buy-btn"
                          disabled={atBaseCap || !canAfford}
                          onClick={() => onUpgradeUnit(u.id, BASE_UPGRADE_CAP)}
                        >
                          {atBaseCap ? (
                            'MAX'
                          ) : (
                            <>
                              <CoinIcon size={14} /> {upCost.toLocaleString()}
                            </>
                          )}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="comic-btn accent-btn buy-btn"
                        disabled={!canAfford}
                        onClick={() => onUnlockUnit(u.id)}
                      >
                        <LockIcon size={13} /> <CoinIcon size={14} /> {u.unlockCost.toLocaleString()}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'castle' && (
          <div className="shop-sections">
            <div className="shop-grid">
              <div className="shop-card">
                <div className="shop-card-title-row">
                  <strong>Castle Fortification</strong>
                  <span className="level-tag">Lv.{progress.castleHpLevel}</span>
                </div>
                <p className="shop-card-desc">
                  Increases starting Player Castle HP. Current: <b>{getPlayerCastleMaxHp(progress.castleHpLevel).toLocaleString()} HP</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.castleHpLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked
                      ? 'Limit break in Overdrive Vault'
                      : `Next: ${getPlayerCastleMaxHp(progress.castleHpLevel + 1).toLocaleString()} HP`}
                  </span>
                  {progress.castleHpLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked ? (
                    <button type="button" className="comic-btn accent-btn buy-btn" onClick={() => setTab('secret')}>
                      <SparkStarIcon size={13} /> Vault
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="comic-btn buy-btn"
                      disabled={progress.castleHpLevel >= BASE_UPGRADE_CAP || progress.gold < castleCost}
                      onClick={() => onUpgradeCastle(BASE_UPGRADE_CAP)}
                    >
                      {progress.castleHpLevel >= BASE_UPGRADE_CAP ? 'MAX' : <><CoinIcon size={14} /> {castleCost.toLocaleString()}</>}
                    </button>
                  )}
                </div>
              </div>

              <div className="shop-card">
                <div className="shop-card-title-row">
                  <strong>Mana Well Economy</strong>
                  <span className="level-tag">Lv.{progress.manaEconLevel}</span>
                </div>
                <p className="shop-card-desc">
                  Faster base mana regen &amp; higher starting cap. Current: <b>{getBaseManaRegen(progress.manaEconLevel, 1)}/s</b> ({getMaxManaPool(progress.manaEconLevel, 1)} max)
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.manaEconLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked
                      ? 'Limit break in Overdrive Vault'
                      : `Next: ${getBaseManaRegen(progress.manaEconLevel + 1, 1)}/s`}
                  </span>
                  {progress.manaEconLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked ? (
                    <button type="button" className="comic-btn accent-btn buy-btn" onClick={() => setTab('secret')}>
                      <SparkStarIcon size={13} /> Vault
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="comic-btn buy-btn"
                      disabled={progress.manaEconLevel >= BASE_UPGRADE_CAP || progress.gold < manaCost}
                      onClick={() => onUpgradeMana(BASE_UPGRADE_CAP)}
                    >
                      {progress.manaEconLevel >= BASE_UPGRADE_CAP ? 'MAX' : <><CoinIcon size={14} /> {manaCost.toLocaleString()}</>}
                    </button>
                  )}
                </div>
              </div>

              <div className="shop-card">
                <div className="shop-card-title-row">
                  <strong>Turret Bow Power</strong>
                  <span className="level-tag">Lv.{progress.bowDamageLevel}</span>
                </div>
                <p className="shop-card-desc">
                  Boosts manual bow arrow damage. Current: <b>{getBowDamage(progress.bowDamageLevel)} DMG</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.bowDamageLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked
                      ? 'Limit break in Overdrive Vault'
                      : `Next: ${getBowDamage(progress.bowDamageLevel + 1)} DMG`}
                  </span>
                  {progress.bowDamageLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked ? (
                    <button type="button" className="comic-btn accent-btn buy-btn" onClick={() => setTab('secret')}>
                      <SparkStarIcon size={13} /> Vault
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="comic-btn buy-btn"
                      disabled={progress.bowDamageLevel >= BASE_UPGRADE_CAP || progress.gold < bowDmgCost}
                      onClick={() => onUpgradeBowDmg(BASE_UPGRADE_CAP)}
                    >
                      {progress.bowDamageLevel >= BASE_UPGRADE_CAP ? 'MAX' : <><CoinIcon size={14} /> {bowDmgCost.toLocaleString()}</>}
                    </button>
                  )}
                </div>
              </div>

              <div className="shop-card">
                <div className="shop-card-title-row">
                  <strong>Bow Reload Speed</strong>
                  <span className="level-tag">Lv.{progress.bowReloadLevel}</span>
                </div>
                <p className="shop-card-desc">
                  Fire manual turret arrows faster. Current reload: <b>{getBowReloadSec(progress.bowReloadLevel).toFixed(2)}s</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.bowReloadLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked
                      ? 'Limit break in Overdrive Vault'
                      : `Next: ${getBowReloadSec(progress.bowReloadLevel + 1).toFixed(2)}s`}
                  </span>
                  {progress.bowReloadLevel >= BASE_UPGRADE_CAP && progress.secretUnlocked ? (
                    <button type="button" className="comic-btn accent-btn buy-btn" onClick={() => setTab('secret')}>
                      <SparkStarIcon size={13} /> Vault
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="comic-btn buy-btn"
                      disabled={progress.bowReloadLevel >= BASE_UPGRADE_CAP || progress.gold < bowReloadCost}
                      onClick={() => onUpgradeBowReload(BASE_UPGRADE_CAP)}
                    >
                      {progress.bowReloadLevel >= BASE_UPGRADE_CAP ? 'MAX' : <><CoinIcon size={14} /> {bowReloadCost.toLocaleString()}</>}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <h3 className="shop-subhead">Turret Arrow Types (Switchable in Battle!)</h3>
            <div className="shop-grid">
              {ARROW_TYPES.map((arrow) => {
                const unlocked = progress.unlockedArrows.includes(arrow.id);
                const selected = progress.selectedArrow === arrow.id;
                return (
                  <div key={arrow.id} className={`shop-card ${selected ? 'equipped-card' : ''}`}>
                    <div className="shop-card-title-row">
                      <strong style={{ color: arrow.color }}>{arrow.name}</strong>
                      {selected && <span className="equipped-badge">DEFAULT</span>}
                    </div>
                    <p className="shop-card-desc">{arrow.description}</p>
                    <div className="shop-card-footer">
                      <span className="next-stat-hint">DMG ×{arrow.damageMult}</span>
                      <button
                        type="button"
                        className={`comic-btn buy-btn ${selected ? 'primary-btn' : ''}`}
                        disabled={!unlocked && progress.gold < arrow.unlockCost}
                        onClick={() => onUnlockOrSelectArrow(arrow.id)}
                      >
                        {selected ? (
                          'Equipped'
                        ) : unlocked ? (
                          'Set Default'
                        ) : (
                          <>
                            <CoinIcon size={14} /> {arrow.unlockCost}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'powers' && (
          <div className="shop-grid">
            {regularPowers.map((pwr) => {
              const unlocked = progress.unlockedPowers.includes(pwr.id);
              const Icon = getPowerIcon(pwr.id);
              return (
                <div key={pwr.id} className={`shop-card ${unlocked ? 'equipped-card' : ''}`}>
                  <div className="shop-card-title-row">
                    <span className="power-title-inline">
                      <Icon size={19} />
                      <strong>{pwr.name}</strong>
                    </span>
                    <span className="level-tag">
                      {pwr.manaCost ? `${pwr.manaCost}M • ` : ''}
                      {pwr.cooldown}s CD
                    </span>
                  </div>
                  <p className="shop-card-desc">{pwr.description}</p>
                  <div className="shop-card-footer">
                    <span className="next-stat-hint">{unlocked ? 'Ready in Battle HUD' : 'Unlock for all battles'}</span>
                    <button
                      type="button"
                      className={`comic-btn buy-btn ${unlocked ? 'primary-btn' : 'accent-btn'}`}
                      disabled={unlocked || progress.gold < pwr.unlockCost}
                      onClick={() => onUnlockPower(pwr.id)}
                    >
                      {unlocked ? (
                        'Unlocked'
                      ) : (
                        <>
                          <CoinIcon size={14} /> {pwr.unlockCost.toLocaleString()}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'themes' && (
          <div className="shop-sections">
            <div className="live-theme-banner">
              <span>Live Preview: <strong>{COSMETIC_THEMES.find((t) => t.id === previewThemeId)?.name}</strong></span>
              <span className="next-stat-hint">Tap any theme card to preview your castle &amp; heroes before unlocking!</span>
            </div>

            <div className="shop-grid">
              {COSMETIC_THEMES.map((theme) => {
                const unlocked = unlockAllCosmetics || progress.unlockedThemes.includes(theme.id);
                const equipped = progress.selectedTheme === theme.id;
                const previewing = previewThemeId === theme.id;
                return (
                  <div
                    key={theme.id}
                    className={`shop-card theme-card ${equipped ? 'equipped-card' : ''} ${previewing ? 'previewing-card' : ''}`}
                    onClick={() => handleSelectPreview(theme.id)}
                  >
                    <ThemePreviewCanvas themeId={theme.id} />
                    <div className="shop-card-title-row" style={{ marginTop: 8 }}>
                      <strong>{theme.name}</strong>
                      {equipped && <span className="equipped-badge">EQUIPPED</span>}
                    </div>
                    <p className="shop-card-desc">{theme.description}</p>
                    <div className="shop-card-footer">
                      <button
                        type="button"
                        className="comic-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectPreview(theme.id);
                        }}
                      >
                        {previewing ? 'Previewing' : 'Preview'}
                      </button>
                      <button
                        type="button"
                        className={`comic-btn buy-btn ${equipped ? 'primary-btn' : 'accent-btn'}`}
                        disabled={!unlocked && progress.gold < theme.unlockCost}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnlockOrSelectTheme(theme.id);
                          setPreviewThemeId(theme.id);
                        }}
                      >
                        {equipped ? (
                          'Equipped'
                        ) : unlocked ? (
                          'Equip'
                        ) : (
                          <>
                            <CoinIcon size={14} /> {theme.unlockCost}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'secret' && progress.secretUnlocked && (
          <div className="shop-sections">
            <div className="secret-vault-banner">
              <div className="secret-vault-banner-title">
                <SparkStarIcon size={20} />
                <strong>OVERDRIVE VAULT — WAVE 100 CONQUEROR</strong>
                {showFirstRevealBanner && <span className="new-tab-pill">FIRST REVEAL!</span>}
              </div>
              <p>
                You survived Wave 100 in Endless Mode! All Lv. 15 upgrade caps are now raised to{' '}
                <strong>Lv. {SECRET_UPGRADE_CAP}</strong>, and <strong>3 Legendary Skills</strong> have been unlocked below.
              </p>
            </div>

            <h3 className="shop-subhead">Legendary Skills (Unlocked by Wave 100!)</h3>
            <div className="shop-grid">
              {secretPowers.map((pwr) => {
                const unlocked = progress.unlockedPowers.includes(pwr.id);
                const Icon = getPowerIcon(pwr.id);
                return (
                  <div key={pwr.id} className={`shop-card secret-card ${unlocked ? 'equipped-card' : ''}`}>
                    <div className="shop-card-title-row">
                      <span className="power-title-inline">
                        <Icon size={20} />
                        <strong>{pwr.name}</strong>
                      </span>
                      <span className="level-tag">{pwr.cooldown}s CD</span>
                    </div>
                    <p className="shop-card-desc">{pwr.description}</p>
                    <div className="shop-card-footer">
                      <span className="next-stat-hint">{unlocked ? 'Ready in Battle HUD' : 'Secret Vault Skill'}</span>
                      <button
                        type="button"
                        className={`comic-btn buy-btn ${unlocked ? 'primary-btn' : 'accent-btn'}`}
                        disabled={unlocked || progress.gold < pwr.unlockCost}
                        onClick={() => onUnlockPower(pwr.id)}
                      >
                        {unlocked ? (
                          'Unlocked'
                        ) : (
                          <>
                            <CoinIcon size={14} /> {pwr.unlockCost.toLocaleString()}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <h3 className="shop-subhead">Castle &amp; Bow Limit Break (Cap: Lv. {SECRET_UPGRADE_CAP})</h3>
            <div className="shop-grid">
              <div className="shop-card secret-card">
                <div className="shop-card-title-row">
                  <strong>Castle Fortification</strong>
                  <span className="level-tag">Lv.{progress.castleHpLevel}/{SECRET_UPGRADE_CAP}</span>
                </div>
                <p className="shop-card-desc">
                  Current: <b>{getPlayerCastleMaxHp(progress.castleHpLevel).toLocaleString()} HP</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.castleHpLevel >= SECRET_UPGRADE_CAP
                      ? 'Overdrive Maxed!'
                      : `Next: ${getPlayerCastleMaxHp(progress.castleHpLevel + 1).toLocaleString()} HP`}
                  </span>
                  <button
                    type="button"
                    className="comic-btn accent-btn buy-btn"
                    disabled={progress.castleHpLevel >= SECRET_UPGRADE_CAP || progress.gold < castleCost}
                    onClick={() => onUpgradeCastle(SECRET_UPGRADE_CAP)}
                  >
                    {progress.castleHpLevel >= SECRET_UPGRADE_CAP ? 'MAX 30' : <><CoinIcon size={14} /> {castleCost.toLocaleString()}</>}
                  </button>
                </div>
              </div>

              <div className="shop-card secret-card">
                <div className="shop-card-title-row">
                  <strong>Mana Well Economy</strong>
                  <span className="level-tag">Lv.{progress.manaEconLevel}/{SECRET_UPGRADE_CAP}</span>
                </div>
                <p className="shop-card-desc">
                  Current: <b>{getBaseManaRegen(progress.manaEconLevel, 1)}/s</b> ({getMaxManaPool(progress.manaEconLevel, 1)} max)
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.manaEconLevel >= SECRET_UPGRADE_CAP
                      ? 'Overdrive Maxed!'
                      : `Next: ${getBaseManaRegen(progress.manaEconLevel + 1, 1)}/s (${getMaxManaPool(progress.manaEconLevel + 1, 1)} max)`}
                  </span>
                  <button
                    type="button"
                    className="comic-btn accent-btn buy-btn"
                    disabled={progress.manaEconLevel >= SECRET_UPGRADE_CAP || progress.gold < manaCost}
                    onClick={() => onUpgradeMana(SECRET_UPGRADE_CAP)}
                  >
                    {progress.manaEconLevel >= SECRET_UPGRADE_CAP ? 'MAX 30' : <><CoinIcon size={14} /> {manaCost.toLocaleString()}</>}
                  </button>
                </div>
              </div>

              <div className="shop-card secret-card">
                <div className="shop-card-title-row">
                  <strong>Turret Bow Power</strong>
                  <span className="level-tag">Lv.{progress.bowDamageLevel}/{SECRET_UPGRADE_CAP}</span>
                </div>
                <p className="shop-card-desc">
                  Current: <b>{getBowDamage(progress.bowDamageLevel)} DMG</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.bowDamageLevel >= SECRET_UPGRADE_CAP
                      ? 'Overdrive Maxed!'
                      : `Next: ${getBowDamage(progress.bowDamageLevel + 1)} DMG`}
                  </span>
                  <button
                    type="button"
                    className="comic-btn accent-btn buy-btn"
                    disabled={progress.bowDamageLevel >= SECRET_UPGRADE_CAP || progress.gold < bowDmgCost}
                    onClick={() => onUpgradeBowDmg(SECRET_UPGRADE_CAP)}
                  >
                    {progress.bowDamageLevel >= SECRET_UPGRADE_CAP ? 'MAX 30' : <><CoinIcon size={14} /> {bowDmgCost.toLocaleString()}</>}
                  </button>
                </div>
              </div>

              <div className="shop-card secret-card">
                <div className="shop-card-title-row">
                  <strong>Bow Reload Speed</strong>
                  <span className="level-tag">Lv.{progress.bowReloadLevel}/{SECRET_UPGRADE_CAP}</span>
                </div>
                <p className="shop-card-desc">
                  Current reload: <b>{getBowReloadSec(progress.bowReloadLevel).toFixed(2)}s</b>
                </p>
                <div className="shop-card-footer">
                  <span className="next-stat-hint">
                    {progress.bowReloadLevel >= SECRET_UPGRADE_CAP
                      ? 'Overdrive Maxed!'
                      : `Next: ${getBowReloadSec(progress.bowReloadLevel + 1).toFixed(2)}s`}
                  </span>
                  <button
                    type="button"
                    className="comic-btn accent-btn buy-btn"
                    disabled={progress.bowReloadLevel >= SECRET_UPGRADE_CAP || progress.gold < bowReloadCost}
                    onClick={() => onUpgradeBowReload(SECRET_UPGRADE_CAP)}
                  >
                    {progress.bowReloadLevel >= SECRET_UPGRADE_CAP ? 'MAX 30' : <><CoinIcon size={14} /> {bowReloadCost.toLocaleString()}</>}
                  </button>
                </div>
              </div>
            </div>

            <h3 className="shop-subhead">Hero Army Limit Break (Cap: Lv. {SECRET_UPGRADE_CAP})</h3>
            <div className="shop-grid">
              {PLAYER_UNITS.map((u) => {
                const unlocked = progress.unlockedUnits.includes(u.id);
                const lv = progress.unitLevels[u.id] ?? 1;
                const mult = getUnitStatMultiplier(lv);
                const upCost = getUpgradeCost(45 + u.tier * 18, lv);
                const canAfford = progress.gold >= (unlocked ? upCost : u.unlockCost);
                const maxLv = lv >= SECRET_UPGRADE_CAP;

                return (
                  <div key={u.id} className={`shop-card secret-card ${unlocked ? '' : 'locked-card'}`}>
                    <div className="shop-card-top">
                      <div className="unit-thumb-box">
                        <UnitMiniIcon unitId={u.id} themeId={progress.selectedTheme} width={52} height={48} />
                      </div>
                      <div className="shop-card-info">
                        <div className="shop-card-title-row">
                          <strong>{u.name}</strong>
                          <span className="tier-badge">Lv.{lv}/{SECRET_UPGRADE_CAP}</span>
                        </div>
                        <div className="shop-stat-chips">
                          <span>HP {Math.round(u.hp * mult).toLocaleString()}</span>
                          {u.healAmount ? (
                            <span>Heal +{Math.round(u.healAmount * mult)}</span>
                          ) : (
                            <span>DMG {Math.round(u.damage * mult)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shop-card-footer">
                      <span className="level-tag">
                        {unlocked ? (maxLv ? 'OVERDRIVE MAX' : '+15% HP & DMG') : 'Locked'}
                      </span>
                      {unlocked ? (
                        <button
                          type="button"
                          className="comic-btn accent-btn buy-btn"
                          disabled={maxLv || !canAfford}
                          onClick={() => onUpgradeUnit(u.id, SECRET_UPGRADE_CAP)}
                        >
                          {maxLv ? (
                            'MAX 30'
                          ) : (
                            <>
                              <CoinIcon size={14} /> {upCost.toLocaleString()}
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="comic-btn accent-btn buy-btn"
                          disabled={!canAfford}
                          onClick={() => onUnlockUnit(u.id)}
                        >
                          <LockIcon size={13} /> <CoinIcon size={14} /> {u.unlockCost.toLocaleString()}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
