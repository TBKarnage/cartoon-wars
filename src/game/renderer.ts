import { getStageBackgroundImage } from './backgrounds';
import {
  ARROW_TYPE_MAP,
  COSMETIC_THEME_MAP,
  ENEMY_CASTLE_X,
  GROUND_Y,
  PLAYER_CASTLE_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './data';
import { ARROW_GRAVITY, TURRET_X, TURRET_Y, type CartoonWarsEngine } from './engine';
import type { BattleUnit, CosmeticThemeDef, CosmeticThemeId, PlayerUnitId, Projectile } from './types';

export interface RenderViewport {
  scale: number;
  offsetX: number;
  offsetY: number;
  viewWorldWidth: number;
  canvasWidth: number;
  canvasHeight: number;
}

export function computeViewport(canvasWidth: number, canvasHeight: number): RenderViewport {
  const safeW = Math.max(1, canvasWidth);
  const safeH = Math.max(1, canvasHeight);
  // Fill viewport height normally; once wider than the full castle-to-castle world, scale uniformly
  // so both castles stay pinned to the edges and the background never stretches past its full span.
  const scaleByHeight = safeH / WORLD_HEIGHT;
  const scaleByWidth = safeW / WORLD_WIDTH;
  const scale = Math.max(scaleByHeight, scaleByWidth);
  const viewWorldWidth = Math.min(WORLD_WIDTH, safeW / Math.max(0.01, scale));
  const offsetY = safeH - WORLD_HEIGHT * scale;
  return {
    scale,
    offsetX: 0,
    offsetY,
    viewWorldWidth,
    canvasWidth: safeW,
    canvasHeight: safeH,
  };
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  engine: CartoonWarsEngine,
  themeId: CosmeticThemeId,
  canvasWidth: number,
  canvasHeight: number,
  timeSec: number,
  meteorHoverWorldX: number | null,
): RenderViewport {
  const theme = COSMETIC_THEME_MAP[themeId] ?? COSMETIC_THEME_MAP.sketchbook;
  const vp = computeViewport(canvasWidth, canvasHeight);
  engine.setViewportWorldWidth(vp.viewWorldWidth);

  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Screen shake
  let shakeX = 0;
  let shakeY = 0;
  if (engine.screenShake > 0) {
    const mag = engine.screenShake * 18;
    shakeX = (Math.random() - 0.5) * mag;
    shakeY = (Math.random() - 0.5) * mag;
  }

  // Sky gradient fallback (screen space)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const effectiveStage = engine.mode === 'endless' ? engine.endlessWave : engine.stage;
  const bgImg = getStageBackgroundImage(effectiveStage);
  if (!bgImg) {
    // Subtle sketchbook graph lines while background loads
    drawSketchbookGrid(ctx, canvasWidth, canvasHeight, theme.paperGrid, engine.cameraX * vp.scale);
  }

  // World transform
  ctx.translate(vp.offsetX, vp.offsetY);
  ctx.scale(vp.scale, vp.scale);
  ctx.translate(-engine.cameraX + shakeX, shakeY);

  // Unique Comic-Book Sketched Stage Background anchored to the full castle-to-castle battlefield span
  if (bgImg) {
    const bleed = 28;
    ctx.drawImage(bgImg, -bleed, -bleed, WORLD_WIDTH + bleed * 2, WORLD_HEIGHT + bleed * 2);

    // Subtle theme atmosphere wash when player equips a non-default cosmetic theme
    if (themeId === 'neon_comic') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.fillRect(-bleed, -bleed, WORLD_WIDTH + bleed * 2, WORLD_HEIGHT + bleed * 2);
    } else if (themeId === 'samurai_ink') {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.14)';
      ctx.fillRect(-bleed, -bleed, WORLD_WIDTH + bleed * 2, WORLD_HEIGHT + bleed * 2);
    } else if (themeId === 'royal_gold') {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.12)';
      ctx.fillRect(-bleed, -bleed, WORLD_WIDTH + bleed * 2, WORLD_HEIGHT + bleed * 2);
    }
  } else {
    // Only draw procedural clouds/hills when stage image is not yet loaded
    drawSkyAndHills(ctx, engine.cameraX, vp.viewWorldWidth, theme, timeSec);
  }

  // Ground battlefield strip (blended cleanly over stage artwork when present)
  drawGround(ctx, theme, Boolean(bgImg));

  // Freeze wave icy tint overlay
  if (engine.freezeWaveTimer > 0) {
    ctx.fillStyle = `rgba(56, 189, 248, ${Math.min(0.16, engine.freezeWaveTimer * 0.05)})`;
    ctx.fillRect(engine.cameraX - 40, -40, vp.viewWorldWidth + 80, WORLD_HEIGHT + 80);
  }

  // Chrono Overdrive violet/cyan speed-line aura
  if (engine.timeWarpTimer > 0) {
    drawTimeWarpAura(ctx, engine.cameraX, vp.viewWorldWidth, engine.timeWarpTimer, timeSec);
  }

  // Castles
  drawPlayerCastle(ctx, engine, theme, timeSec);
  drawEnemyCastle(ctx, engine, timeSec);

  // Divine Aegis protective dome around Player Castle
  if (engine.aegisTimer > 0) {
    drawAegisCastleDome(ctx, engine.aegisTimer, timeSec);
  }

  // Meteor targeting zone indicator
  if (engine.targetingMeteor && meteorHoverWorldX !== null) {
    drawMeteorTargetZone(ctx, meteorHoverWorldX, timeSec);
  }

  // Aiming parabolic arc from bow turret
  if (engine.aim.active && !engine.isDemoSkirmish && !engine.result) {
    drawAimTrajectory(ctx, engine);
  }

  // Units (sort bosses behind/front naturally by y/scale)
  const sortedUnits = [...engine.units].sort((a, b) => a.scale - b.scale);
  for (const unit of sortedUnits) {
    if (unit.x < engine.cameraX - 180 || unit.x > engine.cameraX + vp.viewWorldWidth + 180) continue;
    drawBattleUnit(ctx, unit, theme, engine.battleCryTimer > 0, timeSec);
    if (unit.team === 'player' && !unit.dying && engine.aegisTimer > 0) {
      drawUnitAegisBubble(ctx, unit, timeSec);
    }
  }

  // Projectiles
  for (const p of engine.projectiles) {
    if (p.x < engine.cameraX - 140 || p.x > engine.cameraX + vp.viewWorldWidth + 140) continue;
    drawProjectile(ctx, p);
  }

  // Chain Lightning bolts & sky flash
  if (engine.lightningBolts.length > 0 || engine.lightningFlash > 0) {
    drawLightningEffects(ctx, engine);
  }

  // Particles
  drawParticles(ctx, engine);

  // Floating combat numbers
  drawFloatingTexts(ctx, engine);

  ctx.restore();
  return vp;
}

function drawTimeWarpAura(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  viewW: number,
  timer: number,
  timeSec: number,
): void {
  ctx.save();
  const alpha = Math.min(0.14, timer * 0.04);
  ctx.fillStyle = `rgba(139, 92, 246, ${alpha})`;
  ctx.fillRect(cameraX - 40, -40, viewW + 80, WORLD_HEIGHT + 80);

  // Crisp comic horizontal haste lines
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i += 1) {
    const y = 110 + i * 68;
    const x = cameraX + ((timeSec * 920 + i * 270) % (viewW + 240)) - 120;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 95, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAegisCastleDome(ctx: CanvasRenderingContext2D, timer: number, timeSec: number): void {
  ctx.save();
  const pulse = 1 + Math.sin(timeSec * 7) * 0.025;
  const alpha = Math.min(1, timer * 0.5);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(PLAYER_CASTLE_X + 10, GROUND_Y + 6, 152 * pulse, Math.PI, 0, false);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#10b981';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fde047';
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.restore();
}

function drawUnitAegisBubble(ctx: CanvasRenderingContext2D, unit: BattleUnit, timeSec: number): void {
  ctx.save();
  const r = 34 * unit.scale + Math.sin(timeSec * 8 + unit.uid) * 1.5;
  ctx.beginPath();
  ctx.arc(unit.x, unit.y - 30 * unit.scale, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.78)';
  ctx.stroke();
  ctx.restore();
}

function drawLightningEffects(ctx: CanvasRenderingContext2D, engine: CartoonWarsEngine): void {
  ctx.save();
  if (engine.lightningFlash > 0) {
    ctx.fillStyle = `rgba(254, 249, 195, ${Math.min(0.32, engine.lightningFlash * 1.15)})`;
    ctx.fillRect(engine.cameraX - 40, -40, engine.viewportWorldWidth + 80, WORLD_HEIGHT + 80);
  }
  for (const bolt of engine.lightningBolts) {
    const alpha = Math.max(0, bolt.life / bolt.maxLife);
    ctx.globalAlpha = alpha;
    // Outer dark comic ink stroke
    ctx.beginPath();
    bolt.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 11;
    ctx.stroke();

    // Bright yellow glow
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Crisp white electric core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSketchbookGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  scrollPx: number,
): void {
  const step = 36;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  const startX = -((scrollPx * 0.35) % step);
  ctx.beginPath();
  for (let x = startX; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSkyAndHills(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  viewW: number,
  theme: CosmeticThemeDef,
  timeSec: number,
): void {
  const isNight = theme.id === 'neon_comic';

  // Sun or Crescent Moon
  const celestialX = cameraX * 0.88 + viewW * 0.78;
  ctx.save();
  ctx.beginPath();
  ctx.arc(celestialX, 118, 38, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#e0f2fe' : '#fef08a';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = theme.groundStroke;
  ctx.stroke();
  if (isNight) {
    ctx.beginPath();
    ctx.arc(celestialX + 14, 110, 32, 0, Math.PI * 2);
    ctx.fillStyle = theme.skyTop;
    ctx.fill();
  }
  ctx.restore();

  // Comic ink clouds (parallax)
  ctx.save();
  const cloudFill = isNight ? 'rgba(148, 163, 184, 0.22)' : 'rgba(255, 255, 255, 0.92)';
  const cloudStroke = isNight ? 'rgba(248, 250, 252, 0.35)' : theme.groundStroke;
  for (let i = 0; i < 8; i += 1) {
    const cx = ((i * 360 + timeSec * 10 + 120) % (WORLD_WIDTH + 320)) - 140;
    const cy = 96 + (i % 3) * 44;
    ctx.beginPath();
    ctx.fillStyle = cloudFill;
    ctx.strokeStyle = cloudStroke;
    ctx.lineWidth = 2.6;
    ctx.moveTo(cx - 46, cy + 12);
    ctx.bezierCurveTo(cx - 56, cy - 12, cx - 22, cy - 26, cx - 4, cy - 12);
    ctx.bezierCurveTo(cx + 8, cy - 34, cx + 44, cy - 24, cx + 44, cy - 2);
    ctx.bezierCurveTo(cx + 62, cy, cx + 60, cy + 16, cx + 40, cy + 16);
    ctx.lineTo(cx - 42, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Distant rolling sketched hills
  ctx.save();
  ctx.fillStyle = isNight ? 'rgba(51, 65, 85, 0.65)' : 'rgba(203, 213, 225, 0.45)';
  ctx.strokeStyle = isNight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(27, 29, 36, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-60, GROUND_Y);
  for (let x = -60; x <= WORLD_WIDTH + 120; x += 180) {
    const h = 42 + Math.sin(x * 0.0052) * 34 + Math.cos(x * 0.011) * 18;
    ctx.quadraticCurveTo(x + 90, GROUND_Y - h - 24, x + 180, GROUND_Y - h * 0.4);
  }
  ctx.lineTo(WORLD_WIDTH + 120, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGround(ctx: CanvasRenderingContext2D, theme: CosmeticThemeDef, hasStageArt: boolean): void {
  ctx.save();
  if (hasStageArt) {
    // Subtle translucent ground wash so illustrated foreground terrain shows through while units stay razor-crisp
    const g = ctx.createLinearGradient(0, GROUND_Y - 12, 0, WORLD_HEIGHT);
    g.addColorStop(0, 'rgba(248, 244, 232, 0.25)');
    g.addColorStop(0.2, 'rgba(27, 29, 36, 0.22)');
    g.addColorStop(1, 'rgba(27, 29, 36, 0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(-60, GROUND_Y, WORLD_WIDTH + 120, WORLD_HEIGHT - GROUND_Y + 40);
  } else {
    ctx.fillStyle = theme.groundFill;
    ctx.fillRect(-60, GROUND_Y, WORLD_WIDTH + 120, WORLD_HEIGHT - GROUND_Y + 40);
  }

  // Bold ink top ground line
  ctx.strokeStyle = theme.groundStroke;
  ctx.lineWidth = hasStageArt ? 3.5 : 4.5;
  ctx.globalAlpha = hasStageArt ? 0.78 : 1;
  ctx.beginPath();
  ctx.moveTo(-60, GROUND_Y);
  ctx.lineTo(WORLD_WIDTH + 120, GROUND_Y);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Subtle comic sketch tufts & crosshatch stones along ground
  ctx.lineWidth = 2;
  for (let x = 40; x < WORLD_WIDTH; x += 95) {
    if (!hasStageArt) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 6, GROUND_Y - 8);
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 5, GROUND_Y - 10);
      ctx.stroke();
    }

    // Subtle ground hash marks
    ctx.globalAlpha = hasStageArt ? 0.16 : 0.22;
    ctx.beginPath();
    ctx.moveTo(x + 18, GROUND_Y + 18);
    ctx.lineTo(x + 42, GROUND_Y + 18);
    ctx.moveTo(x + 30, GROUND_Y + 34);
    ctx.lineTo(x + 62, GROUND_Y + 34);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Center battlefield marker flag
  const mid = WORLD_WIDTH * 0.5;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(mid, GROUND_Y);
  ctx.lineTo(mid, GROUND_Y - 24);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mid, GROUND_Y - 26, 4, 0, Math.PI * 2);
  ctx.fillStyle = theme.groundStroke;
  ctx.fill();
  ctx.restore();
}

function drawPlayerCastle(
  ctx: CanvasRenderingContext2D,
  engine: CartoonWarsEngine,
  theme: CosmeticThemeDef,
  timeSec: number,
): void {
  const x = PLAYER_CASTLE_X;
  const y = GROUND_Y;
  const hpRatio = engine.playerCastleHp / Math.max(1, engine.playerCastleMaxHp);

  ctx.save();
  ctx.fillStyle = theme.castleFill;
  ctx.strokeStyle = theme.castleTrim;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  // Main keep
  ctx.beginPath();
  ctx.rect(x - 64, y - 155, 124, 155);
  ctx.fill();
  ctx.stroke();

  // Battlements
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.rect(x - 64 + i * 33, y - 178, 25, 23);
    ctx.fill();
    ctx.stroke();
  }

  // Turret tower on front-right edge
  ctx.beginPath();
  ctx.rect(x + 2, y - 142, 48, 30);
  ctx.fill();
  ctx.stroke();

  // Theme accent roof for samurai / royal
  if (theme.id === 'samurai_ink') {
    ctx.beginPath();
    ctx.moveTo(x - 82, y - 176);
    ctx.quadraticCurveTo(x - 2, y - 224, x + 78, y - 176);
    ctx.closePath();
    ctx.fillStyle = theme.castleFlag;
    ctx.fill();
    ctx.stroke();
  } else if (theme.id === 'royal_gold') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 62, y - 155, 120, 10);
  }

  // Archway Gate
  ctx.beginPath();
  ctx.moveTo(x + 12, y);
  ctx.lineTo(x + 12, y - 62);
  ctx.arc(x + 36, y - 62, 24, Math.PI, 0);
  ctx.lineTo(x + 60, y);
  ctx.closePath();
  ctx.fillStyle = theme.castleTrim;
  ctx.fill();

  // Castle Flag
  const wave = Math.sin(timeSec * 5.2) * 5;
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 178);
  ctx.lineTo(x - 42, y - 238);
  ctx.strokeStyle = theme.castleTrim;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 42, y - 236);
  ctx.quadraticCurveTo(x - 12, y - 236 + wave, x + 12, y - 224 + wave * 0.5);
  ctx.lineTo(x - 42, y - 210);
  ctx.closePath();
  ctx.fillStyle = theme.castleFlag;
  ctx.fill();
  ctx.stroke();

  // Damage cracks if below 60% HP
  if (hpRatio < 0.6) {
    ctx.strokeStyle = theme.castleTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 36, y - 120);
    ctx.lineTo(x - 22, y - 92);
    ctx.lineTo(x - 30, y - 68);
    if (hpRatio < 0.35) {
      ctx.moveTo(x - 8, y - 140);
      ctx.lineTo(x + 4, y - 110);
      ctx.lineTo(x - 10, y - 82);
    }
    ctx.stroke();
  }

  // Mounted Bow Turret + Stick Archer on Tower
  drawCastleTurret(ctx, engine, theme);

  // In-world Castle HP bar
  if (!engine.isDemoSkirmish) {
    drawCastleHpBar(ctx, x - 2, y - 256, hpRatio, '#1b1d24', '#ffffff', `${Math.ceil(engine.playerCastleHp)}`);
  }

  ctx.restore();
}

function drawCastleTurret(
  ctx: CanvasRenderingContext2D,
  engine: CartoonWarsEngine,
  theme: CosmeticThemeDef,
): void {
  const tx = TURRET_X;
  const ty = TURRET_Y;
  const angle = engine.bowAngle;
  const arrowColor = ARROW_TYPE_MAP[engine.selectedArrow]?.color ?? '#1b1d24';
  const cdRatio = engine.bowCooldownMax > 0 ? engine.bowCooldown / engine.bowCooldownMax : 0;

  ctx.save();
  // Stick gunner head peeking over tower
  ctx.fillStyle = theme.unitFill;
  ctx.strokeStyle = theme.unitStroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(tx - 10, ty - 6, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotated Turret Bow
  ctx.translate(tx, ty);
  ctx.rotate(angle);

  // Bow limbs
  ctx.strokeStyle = theme.unitStroke;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(0, 0, 22, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  // Bowstring (pulled back when aiming)
  const pull = engine.aim.active ? -10 : -2;
  ctx.strokeStyle = theme.unitAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -21);
  ctx.lineTo(pull, 0);
  ctx.lineTo(4, 21);
  ctx.stroke();

  // Loaded arrow preview if ready
  if (cdRatio <= 0.05) {
    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pull, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
    ctx.fillStyle = arrowColor;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(23, -5);
    ctx.lineTo(23, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Radial reload indicator right near the turret
  if (!engine.isDemoSkirmish && cdRatio > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(tx, ty - 34, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tx, ty - 34, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cdRatio));
    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemyCastle(
  ctx: CanvasRenderingContext2D,
  engine: CartoonWarsEngine,
  timeSec: number,
): void {
  const x = ENEMY_CASTLE_X;
  const y = GROUND_Y;
  const hpRatio = engine.mode === 'endless' ? 1 : engine.enemyCastleHp / Math.max(1, engine.enemyCastleMaxHp);

  ctx.save();
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1b1d24';

  // Color Tribe vibrant fortress base
  const grad = ctx.createLinearGradient(x - 64, y - 180, x + 64, y);
  grad.addColorStop(0, '#ef4444');
  grad.addColorStop(0.5, '#f97316');
  grad.addColorStop(1, '#9333ea');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.rect(x - 60, y - 160, 124, 160);
  ctx.fill();
  ctx.stroke();

  // Jagged color spires
  const spireColors = ['#ef4444', '#facc15', '#22c55e', '#3b82f6'];
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = spireColors[i];
    ctx.beginPath();
    const sx = x - 60 + i * 31;
    ctx.moveTo(sx, y - 160);
    ctx.lineTo(sx + 15.5, y - 196);
    ctx.lineTo(sx + 31, y - 160);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dark Portal Gate
  ctx.beginPath();
  ctx.moveTo(x - 60, y);
  ctx.lineTo(x - 60, y - 62);
  ctx.arc(x - 36, y - 62, 24, Math.PI, 0);
  ctx.lineTo(x - 12, y);
  ctx.closePath();
  ctx.fillStyle = '#1e1b4b';
  ctx.fill();
  ctx.stroke();

  // Enemy Flag
  const wave = Math.sin(timeSec * 5.6 + 1) * 5;
  ctx.beginPath();
  ctx.moveTo(x + 42, y - 178);
  ctx.lineTo(x + 42, y - 242);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + 42, y - 240);
  ctx.quadraticCurveTo(x + 12, y - 240 + wave, x - 14, y - 226 + wave * 0.5);
  ctx.lineTo(x + 42, y - 212);
  ctx.closePath();
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.stroke();

  // Cracks when damaged
  if (hpRatio < 0.6) {
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x + 28, y - 126);
    ctx.lineTo(x + 10, y - 92);
    ctx.lineTo(x + 22, y - 60);
    ctx.stroke();
  }

  if (!engine.isDemoSkirmish) {
    const label = engine.mode === 'endless' ? `WAVE ${engine.endlessWave}` : `${Math.ceil(engine.enemyCastleHp)}`;
    drawCastleHpBar(ctx, x + 2, y - 258, hpRatio, '#ef4444', '#ffffff', label);
  }

  ctx.restore();
}

function drawCastleHpBar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  ratio: number,
  fillColor: string,
  bgColor: string,
  label: string,
): void {
  const w = 116;
  const h = 16;
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = '#1b1d24';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(centerX - w / 2, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.roundRect(centerX - w / 2 + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, ratio))), h - 4, 6);
  ctx.fill();

  ctx.font = '900 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b1d24';
  ctx.fillText(label, centerX, y - 5);
  ctx.restore();
}

function drawAimTrajectory(ctx: CanvasRenderingContext2D, engine: CartoonWarsEngine): void {
  const arrowDef = ARROW_TYPE_MAP[engine.selectedArrow];
  const color = arrowDef?.color ?? '#1b1d24';
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;

  const steps = 20;
  const totalT = Math.max(0.2, engine.aim.flightTime);
  for (let i = 1; i <= steps; i += 1) {
    const frac = i / steps;
    const t = frac * totalT;
    const px = TURRET_X + engine.aim.vx * t;
    const py = TURRET_Y + engine.aim.vy * t + 0.5 * ARROW_GRAVITY * t * t;
    if (py > GROUND_Y + 6) break;
    const r = Math.max(2.6, 5.2 - frac * 2.2);
    ctx.globalAlpha = Math.max(0.32, 0.95 - frac * 0.5);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Target reticle dead-center on exact landing point
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(engine.aim.targetX, engine.aim.targetY, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(engine.aim.targetX - 21, engine.aim.targetY);
  ctx.lineTo(engine.aim.targetX + 21, engine.aim.targetY);
  ctx.moveTo(engine.aim.targetX, engine.aim.targetY - 21);
  ctx.lineTo(engine.aim.targetX, engine.aim.targetY + 21);
  ctx.stroke();
  ctx.restore();
}

function drawMeteorTargetZone(ctx: CanvasRenderingContext2D, worldX: number, timeSec: number): void {
  const pulse = 1 + Math.sin(timeSec * 10) * 0.08;
  ctx.save();
  ctx.strokeStyle = '#ea580c';
  ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.ellipse(worldX, GROUND_Y - 4, 150 * pulse, 26 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ea580c';
  ctx.fillText('TAP TO DROP METEORS', worldX, GROUND_Y - 52);
  ctx.restore();
}

function drawBattleUnit(
  ctx: CanvasRenderingContext2D,
  unit: BattleUnit,
  theme: CosmeticThemeDef,
  battleCryActive: boolean,
  timeSec: number,
): void {
  const dir = unit.team === 'player' ? 1 : -1;
  const s = unit.scale;

  ctx.save();
  ctx.translate(unit.x, unit.y);

  if (unit.dying) {
    ctx.globalAlpha = Math.max(0, 1 - unit.deathTimer / 0.75);
    ctx.rotate(unit.deathRot);
  }

  // Ground shadow
  if (!unit.dying) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 16 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Battle Cry golden glow for player units
  if (unit.team === 'player' && battleCryActive && !unit.dying) {
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -28 * s, 20 * s, 32 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.scale(dir * s, s);

  const isHitFlash = unit.hitFlash > 0;
  const isPlayer = unit.team === 'player';
  const strokeColor = isHitFlash ? '#ffffff' : isPlayer ? theme.unitStroke : '#1b1d24';
  const bodyColor = isHitFlash ? '#ffffff' : isPlayer ? theme.unitFill : unit.color;
  const limbColor = isHitFlash ? '#ffffff' : isPlayer ? theme.unitStroke : unit.color;
  const accentColor = isHitFlash ? '#ffffff' : isPlayer ? theme.unitAccent : unit.accentColor;

  const swing = Math.sin(unit.walkPhase) * 10;
  const atk = unit.attackAnim > 0 ? Math.sin(unit.attackAnim * Math.PI) : 0;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Special silhouette for Giant Mech / Golem
  if (unit.defId === 'golem') {
    drawGolemBody(ctx, strokeColor, bodyColor, accentColor, swing, atk);
  } else if (unit.defId === 'boss_dragon') {
    drawDragonBoss(ctx, strokeColor, bodyColor, accentColor, swing, atk, timeSec);
  } else {
    // Articulated Stick Figure
    // Legs
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = unit.isBoss ? 5.5 : 3.8;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-8 + swing * 0.9, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(8 - swing * 0.9, 0);
    ctx.stroke();

    // Angel Wings (behind torso)
    if (unit.defId === 'angel') {
      const flap = Math.sin(timeSec * 9 + unit.uid) * 6;
      ctx.fillStyle = isHitFlash ? '#ffffff' : '#ffffff';
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-2, -32);
      ctx.quadraticCurveTo(-24, -52 + flap, -22, -26 + flap * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Boss Warlord Cape
    if (unit.defId === 'boss_warlord') {
      ctx.fillStyle = isHitFlash ? '#ffffff' : '#9f1239';
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-4, -40);
      ctx.lineTo(-26, -6 + Math.sin(timeSec * 6) * 4);
      ctx.lineTo(-6, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Torso
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = unit.defId === 'teal_brute' || unit.isBoss ? 6.5 : 4.2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(atk * 5, -40);
    ctx.stroke();

    // Back arm
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(atk * 3, -36);
    ctx.lineTo(-10 - swing * 0.4, -24);
    ctx.stroke();

    // Head
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(atk * 5, -49, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Expressive Eye
    if (!isHitFlash) {
      ctx.fillStyle = isPlayer ? theme.unitStroke : '#1b1d24';
      ctx.beginPath();
      ctx.arc(4 + atk * 5, -50, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Determined brow
      ctx.strokeStyle = isPlayer ? theme.unitStroke : '#1b1d24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(1 + atk * 5, -54);
      ctx.lineTo(7 + atk * 5, -52.5);
      ctx.stroke();
    }

    // Cosmetic theme headgear on Player Units (unless mage/angel/ninja has signature headgear)
    if (isPlayer && !isHitFlash) {
      drawThemeHeadgear(ctx, unit.defId as PlayerUnitId, theme, atk * 5);
    }

    // Enemy distinct head traits
    if (!isPlayer && !isHitFlash) {
      drawEnemyHeadTraits(ctx, unit.defId, strokeColor, accentColor, atk * 5);
    }

    // Front Weapon Arm + Weapon
    drawUnitWeaponAndArm(ctx, unit, strokeColor, bodyColor, limbColor, accentColor, atk, isHitFlash, timeSec);
  }

  // Frozen ice crystal overlay
  if (unit.frozenTimer > 0 && !unit.dying) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-16, -58, 32, 58, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Unit mini HP bar (only when damaged and alive)
  if (!unit.dying && unit.hp < unit.maxHp && !unit.isBoss) {
    const bw = 30 * Math.min(1.4, s);
    const bh = 4.5;
    const by = unit.y - 68 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 1.4;
    ctx.fillRect(unit.x - bw / 2, by, bw, bh);
    ctx.fillStyle = unit.team === 'player' ? '#16a34a' : '#ef4444';
    ctx.fillRect(unit.x - bw / 2, by, bw * Math.max(0, unit.hp / unit.maxHp), bh);
    ctx.strokeRect(unit.x - bw / 2, by, bw, bh);
    ctx.restore();
  }
}

function drawGolemBody(
  ctx: CanvasRenderingContext2D,
  stroke: string,
  fill: string,
  accent: string,
  swing: number,
  atk: number,
): void {
  // Heavy mech legs
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-14 + swing * 0.4, -22, 10, 22, 4);
  ctx.roundRect(4 - swing * 0.4, -22, 10, 22, 4);
  ctx.fill();
  ctx.stroke();

  // Armored chassis
  ctx.beginPath();
  ctx.roundRect(-18, -54, 36, 36, 8);
  ctx.fill();
  ctx.stroke();

  // Core reactor glow
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, -36, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor Head
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(-11, -67, 22, 14, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-2, -62, 10, 4);

  // Giant Slam Arm
  ctx.save();
  ctx.translate(12, -46);
  ctx.rotate(-0.4 + atk * 1.45);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(-4, 0, 12, 30, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.arc(2, 32, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDragonBoss(
  ctx: CanvasRenderingContext2D,
  stroke: string,
  fill: string,
  accent: string,
  swing: number,
  atk: number,
  timeSec: number,
): void {
  const wingFlap = Math.sin(timeSec * 7.5) * 14;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3.5;

  // Wings
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-4, -44);
  ctx.lineTo(-36, -74 + wingFlap);
  ctx.lineTo(-22, -40 + wingFlap * 0.4);
  ctx.lineTo(-42, -32 + wingFlap * 0.3);
  ctx.lineTo(-8, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail
  ctx.strokeStyle = fill;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-12, -20);
  ctx.quadraticCurveTo(-34, -14, -44, -26 + Math.sin(timeSec * 6) * 5);
  ctx.stroke();

  // Legs
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-6, -18);
  ctx.lineTo(-10 + swing * 0.5, 0);
  ctx.moveTo(8, -18);
  ctx.lineTo(12 - swing * 0.5, 0);
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.ellipse(0, -32, 20, 14, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Neck & Snout
  ctx.beginPath();
  ctx.moveTo(12, -38);
  ctx.lineTo(24 + atk * 6, -54);
  ctx.lineWidth = 7;
  ctx.strokeStyle = fill;
  ctx.stroke();

  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14 + atk * 6, -64, 24, 15, 6);
  ctx.fill();
  ctx.stroke();

  // Horns & Glowing Eye
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(18 + atk * 6, -64);
  ctx.lineTo(10 + atk * 6, -78);
  ctx.lineTo(24 + atk * 6, -64);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(28 + atk * 6, -58, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawThemeHeadgear(
  ctx: CanvasRenderingContext2D,
  defId: PlayerUnitId,
  theme: CosmeticThemeDef,
  offsetX: number,
): void {
  // Unit-specific signature hats take priority where iconic
  if (defId === 'mage') {
    ctx.fillStyle = theme.unitStroke;
    ctx.beginPath();
    ctx.moveTo(-12 + offsetX, -55);
    ctx.lineTo(offsetX - 2, -76);
    ctx.lineTo(11 + offsetX, -55);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (defId === 'angel') {
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(offsetX, -65, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  if (defId === 'ninja') {
    ctx.strokeStyle = theme.unitAccent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-9 + offsetX, -51);
    ctx.lineTo(9 + offsetX, -51);
    ctx.moveTo(-9 + offsetX, -51);
    ctx.lineTo(-22 + offsetX, -47);
    ctx.stroke();
    return;
  }

  if (theme.hatStyle === 'helm') {
    ctx.fillStyle = theme.unitAccent;
    ctx.strokeStyle = theme.unitStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(offsetX, -51, 10.5, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (theme.hatStyle === 'kasa') {
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = theme.unitStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16 + offsetX, -55);
    ctx.lineTo(offsetX, -67);
    ctx.lineTo(16 + offsetX, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (theme.hatStyle === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = theme.unitStroke;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8 + offsetX, -57);
    ctx.lineTo(-7 + offsetX, -66);
    ctx.lineTo(-2 + offsetX, -61);
    ctx.lineTo(offsetX, -67);
    ctx.lineTo(3 + offsetX, -61);
    ctx.lineTo(8 + offsetX, -66);
    ctx.lineTo(8 + offsetX, -57);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (theme.hatStyle === 'visor') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(offsetX, -53, 9, 4);
  }
}

function drawEnemyHeadTraits(
  ctx: CanvasRenderingContext2D,
  defId: string,
  stroke: string,
  accent: string,
  offsetX: number,
): void {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  if (defId === 'red_imp' || defId === 'boss_warlord') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-4 + offsetX, -58);
    ctx.lineTo(-9 + offsetX, -68);
    ctx.lineTo(1 + offsetX, -59);
    ctx.moveTo(4 + offsetX, -58);
    ctx.lineTo(10 + offsetX, -68);
    ctx.lineTo(0 + offsetX, -59);
    ctx.fill();
    ctx.stroke();
  } else if (defId === 'green_goblin') {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(-8 + offsetX, -50);
    ctx.lineTo(-17 + offsetX, -54);
    ctx.lineTo(-9 + offsetX, -45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (defId === 'purple_wizard') {
    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.moveTo(-12 + offsetX, -56);
    ctx.lineTo(offsetX - 2, -77);
    ctx.lineTo(11 + offsetX, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawUnitWeaponAndArm(
  ctx: CanvasRenderingContext2D,
  unit: BattleUnit,
  stroke: string,
  fill: string,
  limb: string,
  accent: string,
  atk: number,
  isHitFlash: boolean,
  timeSec: number,
): void {
  const handX = 11 + atk * 10;
  const handY = -30 + atk * 4;

  // Front Arm
  ctx.strokeStyle = limb;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(atk * 3, -36);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  ctx.save();
  ctx.translate(handX, handY);

  switch (unit.defId) {
    case 'swordsman': {
      ctx.rotate(-0.9 + atk * 1.85);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, -10);
      ctx.stroke();
      // Guard
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(3, -6);
      ctx.lineTo(7, 4);
      ctx.stroke();
      break;
    }
    case 'archer': {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(2, 0, 14, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -13);
      ctx.lineTo(-3, 0);
      ctx.lineTo(4, 13);
      ctx.stroke();
      break;
    }
    case 'shield_knight': {
      // Big Kite Shield
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(2, -16);
      ctx.lineTo(16, -12);
      ctx.lineTo(14, 10);
      ctx.lineTo(6, 18);
      ctx.lineTo(-2, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!isHitFlash) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(7, -10);
        ctx.lineTo(7, 10);
        ctx.moveTo(2, -1);
        ctx.lineTo(12, -1);
        ctx.stroke();
      }
      break;
    }
    case 'spearman':
    case 'green_goblin': {
      const thrust = atk * 18;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-12 + thrust, 4);
      ctx.lineTo(36 + thrust, -4);
      ctx.stroke();
      ctx.fillStyle = unit.team === 'player' ? fill : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(44 + thrust, -5);
      ctx.lineTo(33 + thrust, -10);
      ctx.lineTo(34 + thrust, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'mage':
    case 'purple_wizard':
    case 'angel': {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(6, -22);
      ctx.stroke();
      const orbColor =
        unit.defId === 'angel' ? '#4ade80' : unit.defId === 'mage' ? '#f97316' : '#c084fc';
      ctx.fillStyle = isHitFlash ? '#ffffff' : orbColor;
      ctx.beginPath();
      ctx.arc(7, -25, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'ninja': {
      ctx.rotate(-0.7 + atk * 2.1);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20, -6);
      ctx.moveTo(0, 3);
      ctx.lineTo(18, 8);
      ctx.stroke();
      break;
    }
    case 'orange_bomber': {
      // Holding sizzling round bomb overhead
      ctx.fillStyle = isHitFlash ? '#ffffff' : '#1b1d24';
      ctx.strokeStyle = '#1b1d24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(4, -18, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sparking fuse
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(8, -28);
      ctx.lineTo(14, -36);
      ctx.stroke();
      ctx.fillStyle = Math.sin(timeSec * 30) > 0 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.arc(15, -37, 4.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'teal_brute':
    case 'boss_warlord': {
      ctx.rotate(-0.85 + atk * 1.9);
      ctx.strokeStyle = stroke;
      ctx.fillStyle = unit.defId === 'boss_warlord' ? '#fde047' : '#0f766e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(28, -14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(28, -14, unit.isBoss ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      // Red Imp dagger
      ctx.rotate(-0.5 + atk * 1.6);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(15, -5);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  const angle = Math.atan2(p.vy, p.vx);

  if (p.kind === 'meteor') {
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-4, -3, p.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'fireball' || p.kind === 'magic_bolt' || p.kind === 'boss_fire') {
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, -2, p.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Arrows
    ctx.rotate(angle);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.kind === 'arrow_piercing' ? 4 : 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();

    // Arrowhead
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(10, -5);
    ctx.lineTo(10, 5);
    ctx.closePath();
    ctx.fill();

    // Fletching
    ctx.strokeStyle = p.kind === 'arrow_explosive' ? '#facc15' : '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-20, -4);
    ctx.moveTo(-14, 0);
    ctx.lineTo(-20, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, engine: CartoonWarsEngine): void {
  for (const pt of engine.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    if (pt.shape === 'ring') {
      const progress = 1 - pt.life / pt.maxLife;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4 * (1 - progress * 0.7);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(4, pt.size * progress), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'star') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#1b1d24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const rad = i % 2 === 0 ? pt.size : pt.size * 0.45;
        const a = (i * Math.PI) / 4;
        const px = pt.x + Math.cos(a) * rad;
        const py = pt.y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pt.shape === 'ice') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - pt.size);
      ctx.lineTo(pt.x + pt.size * 0.7, pt.y);
      ctx.lineTo(pt.x, pt.y + pt.size);
      ctx.lineTo(pt.x - pt.size * 0.7, pt.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: CartoonWarsEngine): void {
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of engine.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.globalAlpha = alpha;
    const size = Math.round(17 * ft.scale);
    ctx.font = `900 ${size}px system-ui, -apple-system, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1b1d24';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

export function drawUnitIcon(
  ctx: CanvasRenderingContext2D,
  unitId: PlayerUnitId,
  themeId: CosmeticThemeId,
  w: number,
  h: number,
): void {
  const theme = COSMETIC_THEME_MAP[themeId] ?? COSMETIC_THEME_MAP.sketchbook;
  ctx.clearRect(0, 0, w, h);
  const dummy: BattleUnit = {
    uid: 0,
    team: 'player',
    defId: unitId,
    name: unitId,
    x: w * 0.44,
    y: h * 0.88,
    vx: 0,
    hp: 100,
    maxHp: 100,
    damage: 10,
    range: 40,
    speed: 60,
    attackCooldown: 1,
    attackTimer: 0,
    attackAnim: 0.25,
    walkPhase: 0.4,
    hitFlash: 0,
    knockback: 0,
    knockbackResist: 0,
    scale: unitId === 'golem' ? (h / 92) : (h / 78),
    color: theme.unitStroke,
    accentColor: theme.unitAccent,
    goldReward: 0,
    frozenTimer: 0,
    dying: false,
    deathTimer: 0,
    deathRot: 0,
    deathVx: 0,
    deathVy: 0,
  };
  drawBattleUnit(ctx, dummy, theme, false, 0.5);
}

export function drawThemePreview(
  ctx: CanvasRenderingContext2D,
  themeId: CosmeticThemeId,
  w: number,
  h: number,
): void {
  const theme = COSMETIC_THEME_MAP[themeId] ?? COSMETIC_THEME_MAP.sketchbook;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const gy = h * 0.78;
  ctx.fillStyle = theme.groundFill;
  ctx.fillRect(0, gy, w, h - gy);
  ctx.strokeStyle = theme.groundStroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, gy);
  ctx.lineTo(w, gy);
  ctx.stroke();

  // Mini castle silhouette on left
  ctx.fillStyle = theme.castleFill;
  ctx.strokeStyle = theme.castleTrim;
  ctx.lineWidth = 2.2;
  ctx.fillRect(10, gy - 48, 36, 48);
  ctx.strokeRect(10, gy - 48, 36, 48);
  ctx.fillStyle = theme.castleFlag;
  ctx.fillRect(18, gy - 64, 18, 10);

  // Two mini theme units
  const previewUnits: Array<{ id: PlayerUnitId; x: number }> = [
    { id: 'swordsman', x: w * 0.52 },
    { id: 'shield_knight', x: w * 0.78 },
  ];
  for (const pu of previewUnits) {
    const dummy: BattleUnit = {
      uid: 0,
      team: 'player',
      defId: pu.id,
      name: pu.id,
      x: pu.x,
      y: gy,
      vx: 0,
      hp: 100,
      maxHp: 100,
      damage: 10,
      range: 40,
      speed: 60,
      attackCooldown: 1,
      attackTimer: 0,
      attackAnim: 0.2,
      walkPhase: 0.5,
      hitFlash: 0,
      knockback: 0,
      knockbackResist: 0,
      scale: h / 112,
      color: theme.unitStroke,
      accentColor: theme.unitAccent,
      goldReward: 0,
      frozenTimer: 0,
      dying: false,
      deathTimer: 0,
      deathRot: 0,
      deathVx: 0,
      deathVy: 0,
    };
    drawBattleUnit(ctx, dummy, theme, false, 0.3);
  }
}
