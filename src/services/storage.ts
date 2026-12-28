import defaultConfigRaw from '../config/defaultConfig.json';
import {
  EdgeDeckConfig,
  EdgeDeckConfigSchema,
  ModelCachePayload,
} from '../config/schema';

const CONFIG_STORAGE_KEY = 'edge_deck_config_v1';
const MODELS_CACHE_KEY = 'edge_deck_aa_models_cache_v1';
const LOCAL_SNAPSHOT_KEY = 'edge_deck_aa_local_snapshot_v1';

export const DEFAULT_CONFIG: EdgeDeckConfig =
  EdgeDeckConfigSchema.parse(defaultConfigRaw);

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    typeof chrome.storage.local !== 'undefined'
  );
}

async function getItem<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        resolve((result?.[key] as T) ?? null);
      });
    });
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setItem<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

async function removeItem(key: string): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.remove([key], () => resolve());
    });
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

/**
 * 平滑将 v1 暗黑版配置迁移到 v2 浅色简约版，同时保留用户已填的 API Key 和自定义项。
 */
function migrateConfigIfNeeded(cfg: EdgeDeckConfig): EdgeDeckConfig {
  if (cfg.version >= 2) return cfg;

  const migratedSearch = cfg.searchEngines.map((engine, idx) => {
    const defaultHotkey = idx < 3 ? `Alt+${idx + 1}` : engine.hotkey;
    const isOldNumeric = /^[1-3]$/.test(engine.hotkey.trim());
    return {
      ...engine,
      hotkey: isOldNumeric ? defaultHotkey : engine.hotkey,
    };
  });

  const migratedLinks = cfg.quickLinks.map((link) => {
    const isOldAlt = /^alt\+[1-3]$/i.test(link.hotkey.trim());
    return {
      ...link,
      hotkey: isOldAlt ? '' : link.hotkey,
    };
  });

  return {
    ...cfg,
    version: 2,
    profile: {
      ...cfg.profile,
      title: cfg.profile.title === 'EDGE://DECK' ? 'Edge Deck' : cfg.profile.title,
      accentColor:
        cfg.profile.accentColor === '#22d3ee' ? '#3b82f6' : cfg.profile.accentColor,
      showClockSeconds: false,
    },
    searchEngines: migratedSearch,
    quickLinks: migratedLinks,
    artificialAnalysis: {
      ...cfg.artificialAnalysis,
      chartTheme: 'official',
      topN: cfg.artificialAnalysis.topN === 16 ? 12 : cfg.artificialAnalysis.topN,
    },
  };
}

export async function loadConfig(): Promise<EdgeDeckConfig> {
  const stored = await getItem<unknown>(CONFIG_STORAGE_KEY);
  if (!stored) return DEFAULT_CONFIG;
  const parsed = EdgeDeckConfigSchema.safeParse(stored);
  if (!parsed.success) return DEFAULT_CONFIG;

  if (parsed.data.version < 2) {
    const migrated = migrateConfigIfNeeded(parsed.data);
    await setItem(CONFIG_STORAGE_KEY, migrated);
    return migrated;
  }
  return parsed.data;
}

export async function saveConfig(config: EdgeDeckConfig): Promise<EdgeDeckConfig> {
  const validated = EdgeDeckConfigSchema.parse({ ...config, version: 2 });
  await setItem(CONFIG_STORAGE_KEY, validated);
  return validated;
}

export async function resetConfig(): Promise<EdgeDeckConfig> {
  await removeItem(CONFIG_STORAGE_KEY);
  return DEFAULT_CONFIG;
}

export async function loadModelCache(): Promise<ModelCachePayload | null> {
  return getItem<ModelCachePayload>(MODELS_CACHE_KEY);
}

export async function saveModelCache(payload: ModelCachePayload): Promise<void> {
  await setItem(MODELS_CACHE_KEY, payload);
}

export async function clearModelCache(): Promise<void> {
  await removeItem(MODELS_CACHE_KEY);
}

export async function loadLocalSnapshotImage(): Promise<string | null> {
  return getItem<string>(LOCAL_SNAPSHOT_KEY);
}

export async function saveLocalSnapshotImage(dataUrl: string): Promise<void> {
  await setItem(LOCAL_SNAPSHOT_KEY, dataUrl);
}

export async function clearLocalSnapshotImage(): Promise<void> {
  await removeItem(LOCAL_SNAPSHOT_KEY);
}
