import React, { useEffect, useRef } from 'react';
import { drawThemePreview, drawUnitIcon } from '../game/renderer';
import type { CosmeticThemeId, PlayerUnitId } from '../game/types';

export const UnitMiniIcon: React.FC<{
  unitId: PlayerUnitId;
  themeId: CosmeticThemeId;
  width?: number;
  height?: number;
}> = ({ unitId, themeId, width = 46, height = 42 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.save();
    ctx.scale(dpr, dpr);
    drawUnitIcon(ctx, unitId, themeId, width, height);
    ctx.restore();
  }, [unitId, themeId, width, height]);

  return (
    <canvas
      ref={ref}
      style={{ width, height, display: 'block', pointerEvents: 'none' }}
      aria-hidden="true"
    />
  );
};

export const ThemePreviewCanvas: React.FC<{
  themeId: CosmeticThemeId;
  width?: number;
  height?: number;
}> = ({ themeId, width = 176, height = 86 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.save();
    ctx.scale(dpr, dpr);
    drawThemePreview(ctx, themeId, width, height);
    ctx.restore();
  }, [themeId, width, height]);

  return (
    <canvas
      ref={ref}
      className="theme-preview-canvas"
      style={{ width: '100%', height, display: 'block' }}
      aria-label={`${themeId} theme preview`}
    />
  );
};
