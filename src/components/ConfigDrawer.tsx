import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EdgeDeckConfig,
  EdgeDeckConfigSchema,
  QuickLinkConfig,
  SearchEngineConfig,
} from '../config/schema';

export type ConfigTab = 'general' | 'search' | 'links' | 'aa' | 'json';

interface ConfigDrawerProps {
  open: boolean;
  initialTab: ConfigTab;
  config: EdgeDeckConfig;
  onClose: () => void;
  onSave: (next: EdgeDeckConfig, triggerRefresh?: boolean) => Promise<void>;
  onReset: () => Promise<void>;
}

const ACCENT_PRESETS = [
  '#3b82f6',
  '#121317',
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#8b5cf6',
];

export function ConfigDrawer({
  open,
  initialTab,
  config,
  onClose,
  onSave,
  onReset,
}: ConfigDrawerProps) {
  const [tab, setTab] = useState<ConfigTab>(initialTab);
  const [draft, setDraft] = useState<EdgeDeckConfig>(config);
  const [rawJson, setRawJson] = useState<string>(() => JSON.stringify(config, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDraft(config);
      setRawJson(JSON.stringify(config, null, 2));
      setJsonError(null);
      setStatusMsg(null);
    }
  }, [open, initialTab, config]);

  if (!open) return null;

  const syncDraft = (next: EdgeDeckConfig) => {
    setDraft(next);
    setRawJson(JSON.stringify(next, null, 2));
    setJsonError(null);
  };

  const handleSave = async (triggerRefresh = false) => {
    let candidate: unknown = draft;
    if (tab === 'json') {
      try {
        candidate = JSON.parse(rawJson);
      } catch (err) {
        setJsonError(
          `JSON 语法错误：${err instanceof Error ? err.message : String(err)}`,
        );
        return;
      }
    }

    const parsed = EdgeDeckConfigSchema.safeParse(candidate);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setJsonError(
        `配置校验失败 [${firstIssue.path.join('.')}]：${firstIssue.message}`,
      );
      return;
    }

    const apiChanged =
      parsed.data.artificialAnalysis.apiKey !== config.artificialAnalysis.apiKey ||
      parsed.data.artificialAnalysis.endpoint !== config.artificialAnalysis.endpoint;

    await onSave(parsed.data, triggerRefresh || apiChanged);
    setDraft(parsed.data);
    setRawJson(JSON.stringify(parsed.data, null, 2));
    setJsonError(null);
    setStatusMsg('配置已保存并立即生效');
    window.setTimeout(() => setStatusMsg(null), 2200);
  };

  const handleExportJson = () => {
    const content = JSON.stringify(draft, null, 2);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'edge-deck.config.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('已导出 edge-deck.config.json（可直接覆盖仓库 defaultConfig.json）');
    window.setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      try {
        const parsedJson = JSON.parse(text);
        const validated = EdgeDeckConfigSchema.safeParse(parsedJson);
        if (!validated.success) {
          const issue = validated.error.issues[0];
          setJsonError(
            `导入文件校验失败 [${issue.path.join('.')}]：${issue.message}`,
          );
          return;
        }
        syncDraft(validated.data);
        setStatusMsg('配置文件已载入草稿，点击「保存生效」即可应用');
      } catch (err) {
        setJsonError(
          `文件不是合法 JSON：${err instanceof Error ? err.message : String(err)}`,
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const addSearchEngine = () => {
    const idx = draft.searchEngines.length + 1;
    const item: SearchEngineConfig = {
      id: `engine-${Date.now()}`,
      name: `Engine ${idx}`,
      prefix: `s${idx}`,
      placeholder: '输入关键词搜索...',
      urlTemplate: 'https://www.google.com/search?q={query}',
      accent: '#3b82f6',
      hotkey: idx <= 9 ? `Alt+${idx}` : '',
      enabled: true,
    };
    syncDraft({ ...draft, searchEngines: [...draft.searchEngines, item] });
  };

  const updateSearchEngine = (index: number, patch: Partial<SearchEngineConfig>) => {
    const list = draft.searchEngines.map((item, i) =>
      i === index ? { ...item, ...patch } : item,
    );
    syncDraft({ ...draft, searchEngines: list });
  };

  const removeSearchEngine = (index: number) => {
    if (draft.searchEngines.length <= 1) return;
    syncDraft({
      ...draft,
      searchEngines: draft.searchEngines.filter((_, i) => i !== index),
    });
  };

  const addQuickLink = () => {
    const item: QuickLinkConfig = {
      id: `link-${Date.now()}`,
      name: 'Claude',
      subtitle: 'claude.ai',
      url: 'https://claude.ai/',
      accent: '#d97757',
      badge: '',
      hotkey: '',
      enabled: true,
    };
    syncDraft({ ...draft, quickLinks: [...draft.quickLinks, item] });
  };

  const updateQuickLink = (index: number, patch: Partial<QuickLinkConfig>) => {
    const list = draft.quickLinks.map((item, i) =>
      i === index ? { ...item, ...patch } : item,
    );
    syncDraft({ ...draft, quickLinks: list });
  };

  const removeQuickLink = (index: number) => {
    syncDraft({
      ...draft,
      quickLinks: draft.quickLinks.filter((_, i) => i !== index),
    });
  };

  const inputClass =
    'w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-[#121317] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-500/70 focus:ring-2 focus:ring-blue-500/10 transition';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/20 backdrop-blur-[3px]">
      <div className="w-full max-w-xl h-full bg-white border-l border-slate-200/80 flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#121317]">
              自定义配置
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              可视化修改与底层 JSON 配置文件完全同步
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-6 pt-3 border-b border-slate-100 flex flex-wrap gap-1 text-xs">
          {(
            [
              ['general', '常规'],
              ['search', `搜索栏 (${draft.searchEngines.length})`],
              ['links', `AI 图标 (${draft.quickLinks.length})`],
              ['aa', 'AA 榜单 API'],
              ['json', 'JSON 配置'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (tab === 'json' && id !== 'json') {
                  try {
                    const parsed = EdgeDeckConfigSchema.safeParse(JSON.parse(rawJson));
                    if (parsed.success) {
                      setDraft(parsed.data);
                      setJsonError(null);
                    }
                  } catch {
                    // keep current draft
                  }
                }
                setTab(id);
              }}
              className={`px-3 py-2 rounded-t-lg border-b-2 transition cursor-pointer ${
                tab === id
                  ? 'border-[#121317] text-[#121317] font-semibold'
                  : 'border-transparent text-slate-500 hover:text-[#121317]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {jsonError && (
            <div className="text-xs px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              {jsonError}
            </div>
          )}

          {statusMsg && (
            <div className="text-xs px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              {statusMsg}
            </div>
          )}

          {/* TAB 1: GENERAL */}
          {tab === 'general' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">页面名称</span>
                  <input
                    type="text"
                    value={draft.profile.title}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: { ...draft.profile, title: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">副标题</span>
                  <input
                    type="text"
                    value={draft.profile.subtitle}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: { ...draft.profile, subtitle: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 block">
                  主题强调色
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        syncDraft({
                          ...draft,
                          profile: { ...draft.profile, accentColor: color },
                        })
                      }
                      className="w-7 h-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-105 shadow-xs"
                      style={{
                        backgroundColor: color,
                        borderColor:
                          draft.profile.accentColor === color ? '#121317' : '#ffffff',
                      }}
                    />
                  ))}
                  <input
                    type="text"
                    value={draft.profile.accentColor}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: { ...draft.profile, accentColor: e.target.value },
                      })
                    }
                    className="w-24 rounded-full bg-slate-50 border border-slate-200 px-3 py-1 text-xs font-mono-clean text-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">背景氛围风格</span>
                  <select
                    value={draft.profile.backdropStyle}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: {
                          ...draft.profile,
                          backdropStyle: e.target.value as
                            | 'antigravity'
                            | 'mesh'
                            | 'minimal',
                        },
                      })
                    }
                    className={inputClass}
                  >
                    <option value="antigravity">Antigravity 微光 + 失重微粒（推荐）</option>
                    <option value="mesh">柔和极光网格（静态无动画）</option>
                    <option value="minimal">极简浅灰点阵</option>
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">
                    自定义壁纸 URL（可选，留空用默认氛围）
                  </span>
                  <input
                    type="text"
                    value={draft.profile.backgroundImageUrl}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: {
                          ...draft.profile,
                          backgroundImageUrl: e.target.value,
                        },
                      })
                    }
                    placeholder="https://..."
                    className={`${inputClass} font-mono-clean`}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.profile.autoReleaseOmnibox}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: {
                          ...draft.profile,
                          autoReleaseOmnibox: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#121317]"
                  />
                  <span>新标签页直接进入页面焦点（Alt+1/2/3 与 / 零刷新秒响应）</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.profile.openInNewTab}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        profile: { ...draft.profile, openInNewTab: e.target.checked },
                      })
                    }
                    className="accent-[#121317]"
                  />
                  <span>搜索和快捷图标默认在新标签页打开</span>
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">
                  自定义 CSS 注入（可选）
                </span>
                <textarea
                  rows={5}
                  value={draft.profile.customCss}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      profile: { ...draft.profile, customCss: e.target.value },
                    })
                  }
                  placeholder="/* 按个人喜好覆盖任意样式 */"
                  className={`${inputClass} font-mono-clean resize-y`}
                />
              </label>
            </div>
          )}

          {/* TAB 2: SEARCH ENGINES */}
          {tab === 'search' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  URL 模板中使用 <code className="text-blue-600">{'{query}'}</code> 代表搜索词
                </p>
                <button
                  type="button"
                  onClick={addSearchEngine}
                  className="text-xs px-3 py-1.5 rounded-full bg-[#121317] text-white hover:bg-slate-800 flex items-center gap-1 cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增搜索栏</span>
                </button>
              </div>

              {draft.searchEngines.map((engine, idx) => (
                <div
                  key={engine.id}
                  className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[#121317] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={engine.enabled}
                        onChange={(e) =>
                          updateSearchEngine(idx, { enabled: e.target.checked })
                        }
                        className="accent-[#121317]"
                      />
                      <span>{engine.name}</span>
                    </label>
                    <button
                      type="button"
                      disabled={draft.searchEngines.length <= 1}
                      onClick={() => removeSearchEngine(idx)}
                      className="p-1 rounded-full text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={engine.name}
                      onChange={(e) => updateSearchEngine(idx, { name: e.target.value })}
                      placeholder="引擎名称"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={engine.placeholder}
                      onChange={(e) =>
                        updateSearchEngine(idx, { placeholder: e.target.value })
                      }
                      placeholder="占位提示文字"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={engine.hotkey}
                      onChange={(e) => updateSearchEngine(idx, { hotkey: e.target.value })}
                      placeholder="快捷键如 Alt+1"
                      className={`${inputClass} font-mono-clean`}
                    />
                  </div>

                  <input
                    type="text"
                    value={engine.urlTemplate}
                    onChange={(e) =>
                      updateSearchEngine(idx, { urlTemplate: e.target.value })
                    }
                    placeholder="https://example.com/search?q={query}"
                    className={`${inputClass} font-mono-clean`}
                  />
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: AI SQUARE ICONS */}
          {tab === 'links' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  内置 ChatGPT、Gemini、DeepSeek、Claude 矢量图标，也可添加任意网站
                </p>
                <button
                  type="button"
                  onClick={addQuickLink}
                  className="text-xs px-3 py-1.5 rounded-full bg-[#121317] text-white hover:bg-slate-800 flex items-center gap-1 cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增图标</span>
                </button>
              </div>

              {draft.quickLinks.map((link, idx) => (
                <div
                  key={link.id}
                  className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[#121317] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={link.enabled}
                        onChange={(e) =>
                          updateQuickLink(idx, { enabled: e.target.checked })
                        }
                        className="accent-[#121317]"
                      />
                      <span>{link.name}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removeQuickLink(idx)}
                      className="p-1 rounded-full text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={link.name}
                      onChange={(e) => updateQuickLink(idx, { name: e.target.value })}
                      placeholder="名称"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={link.hotkey}
                      onChange={(e) => updateQuickLink(idx, { hotkey: e.target.value })}
                      placeholder="可选快捷键"
                      className={`${inputClass} font-mono-clean`}
                    />
                    <input
                      type="text"
                      value={link.accent}
                      onChange={(e) => updateQuickLink(idx, { accent: e.target.value })}
                      placeholder="配色 #3b82f6"
                      className={`${inputClass} font-mono-clean`}
                    />
                  </div>

                  <input
                    type="text"
                    value={link.url}
                    onChange={(e) => updateQuickLink(idx, { url: e.target.value })}
                    placeholder="https://..."
                    className={`${inputClass} font-mono-clean`}
                  />
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: ARTIFICIAL ANALYSIS API */}
          {tab === 'aa' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/70 text-xs text-slate-700 space-y-1.5">
                <div className="font-semibold text-[#121317]">
                  获取免费 Artificial Analysis API Key
                </div>
                <p className="text-slate-600 leading-relaxed">
                  1. 前往 Artificial Analysis Insights 免费注册账号并生成 API Key；
                  <br />
                  2. 粘贴至下方并点击「保存并同步榜单」，Key 仅存储在本机浏览器；
                  <br />
                  3. 数据自动本地缓存，新标签页每次打开均为毫秒级渲染。
                </p>
                <a
                  href="https://artificialanalysis.ai/insights"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 font-medium hover:underline pt-1"
                >
                  <span>打开 artificialanalysis.ai 获取免费 Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">
                  API Key (x-api-key)
                </span>
                <input
                  type="password"
                  value={draft.artificialAnalysis.apiKey}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      artificialAnalysis: {
                        ...draft.artificialAnalysis,
                        apiKey: e.target.value,
                      },
                    })
                  }
                  placeholder="aa_xxxxxxxxxxxxxxxxxxxxxxxx"
                  className={`${inputClass} font-mono-clean`}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">API Endpoint</span>
                <input
                  type="text"
                  value={draft.artificialAnalysis.endpoint}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      artificialAnalysis: {
                        ...draft.artificialAnalysis,
                        endpoint: e.target.value,
                      },
                    })
                  }
                  className={`${inputClass} font-mono-clean`}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">
                    后台自动刷新周期（小时）
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={draft.artificialAnalysis.refreshIntervalHours}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        artificialAnalysis: {
                          ...draft.artificialAnalysis,
                          refreshIntervalHours: Math.max(
                            1,
                            Math.min(168, Number(e.target.value) || 6),
                          ),
                        },
                      })
                    }
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-600">
                    展示模型数量 (Top N)
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    value={draft.artificialAnalysis.topN}
                    onChange={(e) =>
                      syncDraft({
                        ...draft,
                        artificialAnalysis: {
                          ...draft.artificialAnalysis,
                          topN: Math.max(5, Math.min(30, Number(e.target.value) || 12)),
                        },
                      })
                    }
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">默认展示模式</span>
                <select
                  value={draft.artificialAnalysis.displayMode}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      artificialAnalysis: {
                        ...draft.artificialAnalysis,
                        displayMode: e.target.value as 'chart' | 'image',
                      },
                    })
                  }
                  className={inputClass}
                >
                  <option value="chart">本地交互竖柱图（对接 AA API）</option>
                  <option value="image">官网原图每日快照（GitHub Actions 自动抓图 / 本地上传）</option>
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">
                  每日官网原图快照 URL（原图模式使用）
                </span>
                <input
                  type="text"
                  value={draft.artificialAnalysis.snapshotImageUrl}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      artificialAnalysis: {
                        ...draft.artificialAnalysis,
                        snapshotImageUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="https://cdn.jsdelivr.net/gh/<你的用户名>/edge-deck@main/snapshots/aa-intelligence-index.png"
                  className={`${inputClass} font-mono-clean`}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-600">默认展示维度</span>
                <select
                  value={draft.artificialAnalysis.defaultMetric}
                  onChange={(e) =>
                    syncDraft({
                      ...draft,
                      artificialAnalysis: {
                        ...draft.artificialAnalysis,
                        defaultMetric: e.target.value as
                          | 'intelligence'
                          | 'speed'
                          | 'price',
                      },
                    })
                  }
                  className={inputClass}
                >
                  <option value="intelligence">Intelligence Index（综合智商）</option>
                  <option value="speed">Output Speed（输出速度）</option>
                  <option value="price">Blended Price（价格）</option>
                </select>
              </label>
            </div>
          )}

          {/* TAB 5: RAW JSON */}
          {tab === 'json' && (
            <div className="space-y-3 h-full flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Code2 className="w-4 h-4 text-slate-700" />
                  <span>导出后可直接覆盖仓库 defaultConfig.json</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="text-xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>复制</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="text-xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>导入</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>

              <textarea
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  setJsonError(null);
                }}
                spellCheck={false}
                className="w-full min-h-[380px] flex-1 rounded-2xl bg-slate-50 border border-slate-200 p-4 font-mono-clean text-xs text-slate-800 leading-relaxed focus:bg-white focus:outline-none focus:border-blue-500/70"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={async () => {
              await onReset();
              setStatusMsg('已恢复为默认配置');
            }}
            className="text-xs px-3 py-1.5 rounded-full border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢复默认</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="text-xs px-3.5 py-1.5 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>导出配置</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave(tab === 'aa')}
              className="text-xs px-4 py-1.5 rounded-full bg-[#121317] hover:bg-slate-800 text-white font-medium flex items-center gap-1.5 cursor-pointer transition shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{tab === 'aa' ? '保存并同步榜单' : '保存生效'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
