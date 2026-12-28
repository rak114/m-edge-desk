import { useCallback, useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { EdgeDeckConfig, ModelCachePayload } from './config/schema';
import {
  DEFAULT_CONFIG,
  loadConfig,
  resetConfig,
  saveConfig,
} from './services/storage';
import { fetchArtificialAnalysisModels } from './services/artificialAnalysis';
import { SearchDeck } from './components/SearchDeck';
import { QuickLaunch } from './components/QuickLaunch';
import { IntelligenceChart } from './components/IntelligenceChart';
import { ConfigDrawer, ConfigTab } from './components/ConfigDrawer';
import { AmbientBackdrop } from './components/AmbientBackdrop';

function matchesHotkey(e: KeyboardEvent, hotkey: string): boolean {
  const normalized = hotkey.trim().toLowerCase();
  if (!normalized) return false;
  const parts = normalized.split('+').map((p) => p.trim());
  const keyPart = parts[parts.length - 1];
  const needsAlt = parts.includes('alt');
  const needsCtrl = parts.includes('ctrl') || parts.includes('cmd');
  const needsShift = parts.includes('shift');

  return (
    e.altKey === needsAlt &&
    (e.ctrlKey || e.metaKey) === needsCtrl &&
    e.shiftKey === needsShift &&
    e.key.toLowerCase() === keyPart
  );
}

function hasModifier(hotkey: string): boolean {
  const lower = hotkey.toLowerCase();
  return lower.includes('alt+') || lower.includes('ctrl+') || lower.includes('cmd+');
}

export function App() {
  const [config, setConfig] = useState<EdgeDeckConfig>(DEFAULT_CONFIG);
  const [hydrated, setHydrated] = useState(false);
  const [modelPayload, setModelPayload] = useState<ModelCachePayload | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [fetchError, setFetchError] = useState<string | undefined>(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<ConfigTab>('general');

  const initialFocusIndex = (() => {
    const raw = new URLSearchParams(window.location.search).get('focus');
    if (raw !== null) {
      const n = Number(raw);
      return Number.isInteger(n) && n >= 0 ? n : 0;
    }
    return 0;
  })();

  const searchInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const focusSearchByIndex = useCallback(
    (index: number): boolean => {
      const enabled = config.searchEngines.filter((e) => e.enabled);
      const targetEngine = enabled[index];
      if (!targetEngine) return false;
      const inputEl = searchInputRefs.current[targetEngine.id];
      if (!inputEl) return false;
      window.focus();
      inputEl.focus();
      inputEl.select();
      return document.hasFocus() && document.activeElement === inputEl;
    },
    [config.searchEngines],
  );

  // Focus default search box (Bing, index 0) or ?focus=N on initial page load
  useEffect(() => {
    if (!hydrated || initialFocusIndex === null) return;

    const raf = window.requestAnimationFrame(() => {
      focusSearchByIndex(initialFocusIndex);
    });
    const timer = window.setTimeout(() => {
      focusSearchByIndex(initialFocusIndex);
    }, 60);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [hydrated, initialFocusIndex, focusSearchByIndex]);

  // Listen for background.js chrome.commands messages (works even when focus is in Edge address bar)
  useEffect(() => {
    if (
      typeof chrome === 'undefined' ||
      typeof chrome.runtime === 'undefined' ||
      !chrome.runtime.onMessage
    ) {
      return;
    }

    const listener = (
      message: unknown,
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response?: unknown) => void,
    ) => {
      if (
        message &&
        typeof message === 'object' &&
        (message as { type?: string }).type === 'FOCUS_SEARCH_INDEX'
      ) {
        const idx = (message as { index?: number }).index;
        if (typeof idx === 'number') {
          const focused = focusSearchByIndex(idx);
          sendResponse({ focused });
          return true;
        }
      }
      return undefined;
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [focusSearchByIndex]);

  const refreshModels = useCallback(
    async (aaConfig: EdgeDeckConfig['artificialAnalysis'], forceRefresh = false) => {
      setLoadingModels(true);
      setFetchError(undefined);
      try {
        const result = await fetchArtificialAnalysisModels(aaConfig, { forceRefresh });
        setModelPayload(result.payload);
        setFetchError(result.error);
      } finally {
        setLoadingModels(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    loadConfig().then((loaded) => {
      if (!active) return;
      setConfig(loaded);
      setHydrated(true);
      refreshModels(loaded.artificialAnalysis, false);
    });
    return () => {
      active = false;
    };
  }, [refreshModels]);

  // Apply accent color & custom CSS
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--deck-accent',
      config.profile.accentColor,
    );

    const styleId = 'edge-deck-custom-css';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = config.profile.customCss || '';
  }, [config.profile.accentColor, config.profile.customCss]);

  // Global keyboard shortcuts (Alt+1/2/3 switches search boxes even while typing!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        return;
      }

      if (drawerOpen) return;

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      for (const engine of config.searchEngines) {
        if (!engine.enabled || !engine.hotkey) continue;
        if (isTyping && !hasModifier(engine.hotkey)) continue;
        if (matchesHotkey(e, engine.hotkey)) {
          e.preventDefault();
          const inputEl = searchInputRefs.current[engine.id];
          inputEl?.focus();
          inputEl?.select();
          return;
        }
      }

      for (const link of config.quickLinks) {
        if (!link.enabled || !link.hotkey) continue;
        if (isTyping && !hasModifier(link.hotkey)) continue;
        if (matchesHotkey(e, link.hotkey)) {
          e.preventDefault();
          if (config.profile.openInNewTab) {
            window.open(link.url, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = link.url;
          }
          return;
        }
      }

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        focusSearchByIndex(0);
        return;
      }

      if (!isTyping && e.key === ',') {
        e.preventDefault();
        setDrawerTab('general');
        setDrawerOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, drawerOpen]);

  const handleSaveConfig = async (
    next: EdgeDeckConfig,
    triggerRefresh = false,
  ) => {
    const saved = await saveConfig(next);
    setConfig(saved);
    if (triggerRefresh) {
      await refreshModels(saved.artificialAnalysis, true);
    }
  };

  const handleResetConfig = async () => {
    const restored = await resetConfig();
    setConfig(restored);
    await refreshModels(restored.artificialAnalysis, false);
  };

  const handleChangeDisplayMode = async (mode: 'chart' | 'image') => {
    const next: EdgeDeckConfig = {
      ...config,
      artificialAnalysis: {
        ...config.artificialAnalysis,
        displayMode: mode,
      },
    };
    const saved = await saveConfig(next);
    setConfig(saved);
  };

  const openConfigAt = (tab: ConfigTab = 'general') => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  };

  const hasCustomBgImage = Boolean(config.profile.backgroundImageUrl.trim());
  const backdropClass =
    config.profile.backdropStyle === 'minimal'
      ? 'bg-minimal-canvas'
      : 'bg-antigravity-canvas';

  return (
    <div
      className={`${backdropClass} relative min-h-screen w-full px-5 sm:px-8 py-4 flex flex-col justify-center overflow-x-hidden`}
      style={
        hasCustomBgImage
          ? {
              backgroundImage: `linear-gradient(rgba(244,247,252,0.45), rgba(244,247,252,0.45)), url(${config.profile.backgroundImageUrl.trim()})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundAttachment: 'fixed',
            }
          : undefined
      }
    >
      <AmbientBackdrop
        enabled={!hasCustomBgImage && config.profile.backdropStyle === 'antigravity'}
      />

      {/* Detached minimal utility buttons pinned to top-right corner of viewport */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        <a
          href="https://rewards.bing.com/"
          target={config.profile.openInNewTab ? '_blank' : '_self'}
          rel={config.profile.openInNewTab ? 'noopener noreferrer' : undefined}
          title="Microsoft Rewards"
          aria-label="Microsoft Rewards"
          className="w-9 h-9 rounded-full bg-white/80 hover:bg-white backdrop-blur-md border border-white/90 shadow-[0_4px_14px_-4px_rgba(18,19,23,0.16)] text-amber-500 hover:text-amber-600 flex items-center justify-center transition cursor-pointer"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-[18px] h-[18px]"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="12" cy="9.5" r="5.5" fill="#F59E0B" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M12 6.8l.82 1.66 1.83.27-1.32 1.29.31 1.82L12 10.98l-1.64.86.31-1.82-1.32-1.29 1.83-.27L12 6.8z"
              fill="currentColor"
            />
            <path
              d="M8.8 14.3L7.5 21l4.5-2.1 4.5 2.1-1.3-6.7"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>

        <button
          type="button"
          onClick={() => openConfigAt('general')}
          title="自定义配置（快捷键 ,）"
          aria-label="自定义配置"
          className="w-9 h-9 rounded-full bg-white/80 hover:bg-white backdrop-blur-md border border-white/90 shadow-[0_4px_14px_-4px_rgba(18,19,23,0.16)] text-slate-600 hover:text-[#121317] flex items-center justify-center transition cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      <main
        className={`relative z-10 w-full max-w-[1180px] mx-auto flex flex-col gap-3 transition-opacity duration-200 ${
          hydrated ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Block 1: Parallel Search Bars (Alt+1 / Alt+2 / Alt+3) */}
        <SearchDeck
          engines={config.searchEngines}
          openInNewTab={config.profile.openInNewTab}
          initialFocusIndex={initialFocusIndex}
          inputRefs={searchInputRefs}
        />

        {/* Block 2: Square AI Quick Launch Icons */}
        <QuickLaunch
          links={config.quickLinks}
          openInNewTab={config.profile.openInNewTab}
        />

        {/* Block 3: Artificial Analysis Intelligence Index Leaderboard */}
        <IntelligenceChart
          aaConfig={config.artificialAnalysis}
          payload={modelPayload}
          loading={loadingModels}
          error={fetchError}
          onRefresh={() => refreshModels(config.artificialAnalysis, true)}
          onOpenApiConfig={() => openConfigAt('aa')}
          onChangeDisplayMode={handleChangeDisplayMode}
        />
      </main>

      <ConfigDrawer
        open={drawerOpen}
        initialTab={drawerTab}
        config={config}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveConfig}
        onReset={handleResetConfig}
      />
    </div>
  );
}

export default App;
