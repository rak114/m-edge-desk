import { FormEvent, RefObject, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SearchEngineConfig } from '../config/schema';
import { SearchBrandIcon } from './BrandIcons';

interface SearchDeckProps {
  engines: SearchEngineConfig[];
  openInNewTab: boolean;
  initialFocusIndex?: number | null;
  inputRefs: RefObject<Record<string, HTMLInputElement | null>>;
}

export function SearchDeck({
  engines,
  openInNewTab,
  initialFocusIndex = null,
  inputRefs,
}: SearchDeckProps) {
  const enabledEngines = engines.filter((e) => e.enabled);
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const handleSubmit = (
    e: FormEvent,
    engine: SearchEngineConfig,
    forceNewTab?: boolean,
  ) => {
    e.preventDefault();
    const q = (queries[engine.id] ?? '').trim();
    if (!q) return;

    const targetUrl = engine.urlTemplate.replace('{query}', encodeURIComponent(q));
    if (forceNewTab || openInNewTab) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = targetUrl;
    }
  };

  if (enabledEngines.length === 0) return null;

  const hasAnyFocus = focusedId !== null && enabledEngines.length > 1;

  return (
    <section aria-label="Search Engines" className="ag-block px-4 py-2.5">
      <div className="flex flex-col md:flex-row gap-3 w-full">
        {enabledEngines.map((engine, idx) => {
          const isFocused = focusedId === engine.id;
          const isCompressed = hasAnyFocus && !isFocused;
          const value = queries[engine.id] ?? '';

          // Elastic ratio: equal (1:1:1) when idle, active expands smoothly to ~56% while siblings compress cleanly
          const flexGrow =
            enabledEngines.length === 1
              ? 1
              : !hasAnyFocus
                ? 1
                : isFocused
                  ? 2.7
                  : 0.72;

          return (
            <form
              key={engine.id}
              onSubmit={(e) => handleSubmit(e, engine, false)}
              onClick={() => inputRefs.current?.[engine.id]?.focus()}
              className="ag-search-pill rounded-full px-4 py-2.5 flex items-center gap-2.5 min-w-0 cursor-text"
              style={{
                flexGrow,
                flexShrink: 1,
                flexBasis: '0%',
                transition:
                  'flex-grow 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease, border-color 180ms ease, box-shadow 200ms ease, opacity 180ms ease',
                backgroundColor: isFocused ? '#ffffff' : undefined,
                borderColor: isFocused ? 'rgba(59, 130, 246, 0.55)' : undefined,
                boxShadow: isFocused
                  ? '0 0 0 4px rgba(59, 130, 246, 0.11), 0 8px 20px -12px rgba(59, 130, 246, 0.25)'
                  : undefined,
                opacity: isCompressed ? 0.78 : 1,
              }}
            >
              <SearchBrandIcon
                id={engine.id}
                name={engine.name}
                urlTemplate={engine.urlTemplate}
              />

              <input
                ref={(el) => {
                  if (inputRefs.current) {
                    inputRefs.current[engine.id] = el;
                  }
                }}
                autoFocus={initialFocusIndex === idx}
                type="text"
                value={value}
                onFocus={() => setFocusedId(engine.id)}
                onBlur={() => setFocusedId((cur) => (cur === engine.id ? null : cur))}
                onChange={(e) =>
                  setQueries((prev) => ({ ...prev, [engine.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleSubmit(e, engine, true);
                  } else if (e.key === 'Escape') {
                    setQueries((prev) => ({ ...prev, [engine.id]: '' }));
                    e.currentTarget.blur();
                  }
                }}
                placeholder={
                  isCompressed
                    ? engine.name
                    : engine.placeholder || `在 ${engine.name} 中搜索...`
                }
                aria-label={`${engine.name} search`}
                className="w-full min-w-0 bg-transparent text-[13.5px] text-[#121317] placeholder:text-slate-400 focus:outline-none truncate"
              />

              <div className="shrink-0 flex items-center">
                {value.trim() ? (
                  <button
                    type="submit"
                    title="回车搜索（Ctrl+Enter 新标签打开）"
                    className="w-6 h-6 rounded-full bg-[#121317] text-white flex items-center justify-center hover:bg-slate-700 transition cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : engine.hotkey && !isCompressed ? (
                  <kbd className="font-mono-clean text-[10.5px] px-2 py-0.5 rounded-full bg-white text-slate-400 border border-slate-200/80 select-none whitespace-nowrap">
                    {engine.hotkey}
                  </kbd>
                ) : null}
              </div>
            </form>
          );
        })}
      </div>
    </section>
  );
}
