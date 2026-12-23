export const APP_VERSION = '1.2.0';
export const GAME_NAME = 'Cartoon Wars';
export const GAME_SLUG = 'cartoon-wars';
export const HUB_URL = 'https://games.burks.pro/';

export interface AppSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  parentWebhookUrl: string;
  parentEmail: string;
  parentPin: string;
  unlockAllStages: boolean;
  unlockAllCosmetics: boolean;
}

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

export const APP_DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  musicEnabled: true,
  parentWebhookUrl: env.VITE_PARENT_WEBHOOK_URL ?? '',
  parentEmail: env.VITE_PARENT_EMAIL ?? '',
  parentPin: env.VITE_PARENT_PIN || '1234',
  unlockAllStages: env.VITE_UNLOCK_ALL_STAGES === 'true',
  unlockAllCosmetics: env.VITE_UNLOCK_ALL_COSMETICS === 'true',
};
