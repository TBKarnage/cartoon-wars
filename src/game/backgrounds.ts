import { getStageMeta } from './data';

const bgCache = new Map<number, HTMLImageElement>();

declare global {
  interface Window {
    __CARTOON_WARS_BG_MAP__?: Record<number, string>;
  }
}

export function getStageBackgroundImage(stage: number): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  const meta = getStageMeta(stage);
  const existing = bgCache.get(meta.stage);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }

  const img = new Image();
  const inlineSrc = window.__CARTOON_WARS_BG_MAP__?.[meta.stage];
  img.src = inlineSrc || meta.bgPath;
  bgCache.set(meta.stage, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadStageBackground(stage: number): void {
  getStageBackgroundImage(stage);
}
