import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Image as ImageIcon, KeyRound, RefreshCw, Upload } from 'lucide-react';
import {
  ArtificialAnalysisConfig,
  LLMModelEntry,
  ModelCachePayload,
} from '../config/schema';
import {
  clearLocalSnapshotImage,
  loadLocalSnapshotImage,
  saveLocalSnapshotImage,
} from '../services/storage';

interface IntelligenceChartProps {
  aaConfig: ArtificialAnalysisConfig;
  payload: ModelCachePayload | null;
  loading: boolean;
  error?: string;
  onRefresh: () => void;
  onOpenApiConfig: () => void;
  onChangeDisplayMode: (mode: 'chart' | 'image') => void;
}

type MetricKey = 'intelligence' | 'speed' | 'price';
type FilterKey = 'all' | 'open' | 'proprietary';

const AA_SOURCE_URL =
  'https://artificialanalysis.ai/models#artificial-analysis-intelligence-index-chart';

function getMetricValue(model: LLMModelEntry, metric: MetricKey): number | undefined {
  if (metric === 'intelligence') return model.intelligenceIndex;
  if (metric === 'speed') return model.outputTokensPerSecond;
  return model.pricePer1MBlended;
}

function formatShortValue(value: number, metric: MetricKey): string {
  if (metric === 'intelligence') {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
  if (metric === 'speed') return `${Math.round(value)}`;
  return value < 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(1)}`;
}

function getMetricMeta(metric: MetricKey) {
  if (metric === 'intelligence') {
    return {
      title: 'Artificial Analysis Intelligence Index',
      subtitle: 'Composite benchmark score across reasoning, coding & knowledge · Higher is better',
      yAxisLabel: 'Intelligence Index',
      sortDesc: true,
    };
  }
  if (metric === 'speed') {
    return {
      title: 'Output Speed (Tokens / Second)',
      subtitle: 'Median output speed across evaluations · Higher is faster',
      yAxisLabel: 'Tokens / sec',
      sortDesc: true,
    };
  }
  return {
    title: 'Blended Price (USD / 1M Tokens)',
    subtitle: '3:1 Input to Output blended price · Lower is cheaper',
    yAxisLabel: 'USD / 1M Tokens',
    sortDesc: false,
  };
}

/**
 * Generates an SVG path for a vertical bar with rounded top corners and crisp flat bottom.
 */
function roundedTopRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): string {
  const r = Math.min(radius, w / 2, h);
  if (h <= 0) return '';
  return [
    `M ${x} ${y + h}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h}`,
    'Z',
  ].join(' ');
}

function shortenModelLabel(name: string): string {
  return name.length > 21 ? `${name.slice(0, 19)}…` : name;
}

export function IntelligenceChart({
  aaConfig,
  payload,
  loading,
  error,
  onRefresh,
  onOpenApiConfig,
  onChangeDisplayMode,
}: IntelligenceChartProps) {
  const [metric, setMetric] = useState<MetricKey>(aaConfig.defaultMetric);
  const [filter, setFilter] = useState<FilterKey>(aaConfig.openWeightsFilter);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [localSnapshot, setLocalSnapshot] = useState<string | null>(null);
  const [imgCacheBuster, setImgCacheBuster] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [imgError, setImgError] = useState(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadLocalSnapshotImage().then((data) => setLocalSnapshot(data));
  }, []);

  useEffect(() => {
    setMetric(aaConfig.defaultMetric);
  }, [aaConfig.defaultMetric]);

  useEffect(() => {
    setFilter(aaConfig.openWeightsFilter);
  }, [aaConfig.openWeightsFilter]);

  useEffect(() => {
    setImgError(false);
  }, [aaConfig.snapshotImageUrl, imgCacheBuster]);

  const isImageMode = aaConfig.displayMode === 'image';

  const resolvedRemoteImageUrl = useMemo(() => {
    const raw = aaConfig.snapshotImageUrl.trim();
    if (!raw) return '';
    try {
      const u = new URL(raw);
      u.searchParams.set('d', imgCacheBuster);
      return u.toString();
    } catch {
      return raw;
    }
  }, [aaConfig.snapshotImageUrl, imgCacheBuster]);

  const activeImageSrc = resolvedRemoteImageUrl || localSnapshot || '';

  const handleUploadLocalPng = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      if (dataUrl.startsWith('data:image/')) {
        await saveLocalSnapshotImage(dataUrl);
        setLocalSnapshot(dataUrl);
        setImgError(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const metricMeta = getMetricMeta(metric);

  const visibleModels = useMemo(() => {
    const raw = payload?.models ?? [];
    const filtered = raw.filter((m) => {
      if (filter === 'open' && !m.isOpenWeights) return false;
      if (filter === 'proprietary' && m.isOpenWeights) return false;
      const val = getMetricValue(m, metric);
      return val !== undefined && val > 0;
    });

    const sorted = [...filtered].sort((a, b) => {
      const va = getMetricValue(a, metric) ?? 0;
      const vb = getMetricValue(b, metric) ?? 0;
      return metricMeta.sortDesc ? vb - va : va - vb;
    });

    return sorted.slice(0, aaConfig.topN);
  }, [payload, filter, metric, metricMeta.sortDesc, aaConfig.topN]);

  const maxVal = useMemo(() => {
    if (visibleModels.length === 0) return 100;
    const rawMax = Math.max(...visibleModels.map((m) => getMetricValue(m, metric) ?? 0));
    if (metric === 'intelligence') {
      return Math.min(100, Math.ceil((rawMax + 8) / 10) * 10);
    }
    if (metric === 'speed') {
      return Math.ceil((rawMax * 1.15) / 50) * 50;
    }
    return Math.ceil(rawMax * 1.18 * 10) / 10;
  }, [visibleModels, metric]);

  // Compact single-screen SVG coordinate system (fits comfortably in 1080p / laptop viewports)
  const SVG_W = 960;
  const SVG_H = 286;
  const PAD_LEFT = 54;
  const PAD_RIGHT = 18;
  const PAD_TOP = 24;
  const BASELINE_Y = 192;
  const PLOT_W = SVG_W - PAD_LEFT - PAD_RIGHT;
  const PLOT_H = BASELINE_Y - PAD_TOP;

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const value = maxVal * ratio;
      const y = BASELINE_Y - ratio * PLOT_H;
      return {
        value: metric === 'price' ? Number(value.toFixed(1)) : Math.round(value),
        y,
      };
    });
  }, [maxVal, metric, BASELINE_Y, PLOT_H]);

  const count = Math.max(visibleModels.length, 1);
  const slotW = PLOT_W / count;
  const barW = Math.min(40, Math.max(18, slotW * 0.56));

  const hoveredModel =
    hoveredIndex !== null ? visibleModels[hoveredIndex] ?? null : null;

  // Smart horizontal percentage for floating tooltip so it never overflows left/right
  const tooltipLeftPct =
    hoveredIndex !== null
      ? Math.max(
          14,
          Math.min(
            86,
            ((PAD_LEFT + (hoveredIndex + 0.5) * slotW) / SVG_W) * 100,
          ),
        )
      : 50;

  return (
    <section
      aria-label="Artificial Analysis Intelligence Index"
      className="ag-block px-5 py-4 sm:px-6 sm:py-4 flex flex-col gap-3"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15.5px] font-semibold tracking-tight text-[#121317]">
            {metricMeta.title}
          </h2>
          {payload?.indexVersion && (
            <span className="font-mono-clean text-[10.5px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70">
              {payload.indexVersion}
            </span>
          )}
          {!isImageMode && !aaConfig.apiKey.trim() && (
            <button
              type="button"
              onClick={onOpenApiConfig}
              className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-700 hover:bg-amber-100 inline-flex items-center gap-1 transition cursor-pointer"
            >
              <KeyRound className="w-3 h-3" />
              <span>填入免费 API Key 同步实时数据</span>
            </button>
          )}
        </div>

        {/* Clean Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Display mode switch: Interactive Chart vs Official Snapshot Image */}
          <div className="inline-flex rounded-full bg-slate-100/90 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeDisplayMode('chart')}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                !isImageMode
                  ? 'bg-white text-[#121317] font-medium shadow-xs'
                  : 'text-slate-500 hover:text-[#121317]'
              }`}
            >
              交互图
            </button>
            <button
              type="button"
              onClick={() => onChangeDisplayMode('image')}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                isImageMode
                  ? 'bg-white text-[#121317] font-medium shadow-xs'
                  : 'text-slate-500 hover:text-[#121317]'
              }`}
            >
              官网原图
            </button>
          </div>

          {!isImageMode && (
            <>
              <div className="inline-flex rounded-full bg-slate-100/90 p-0.5 text-xs">
                {(
                  [
                    ['intelligence', 'Index'],
                    ['speed', 'Speed'],
                    ['price', 'Price'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMetric(k)}
                    className={`px-3 py-1 rounded-full transition cursor-pointer ${
                      metric === k
                        ? 'bg-white text-[#121317] font-medium shadow-xs'
                        : 'text-slate-500 hover:text-[#121317]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-full bg-slate-100/90 p-0.5 text-xs">
                {(
                  [
                    ['all', 'All'],
                    ['proprietary', 'Proprietary'],
                    ['open', 'Open Weights'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k)}
                    className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                      filter === k
                        ? 'bg-white text-[#121317] font-medium shadow-xs'
                        : 'text-slate-500 hover:text-[#121317]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {isImageMode && (
            <>
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="text-xs px-3 py-1.5 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>上传本地官网图</span>
              </button>
              <input
                ref={uploadRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadLocalPng}
                className="hidden"
              />
            </>
          )}

          <button
            type="button"
            onClick={() => {
              if (isImageMode) {
                setImgCacheBuster(String(Date.now()));
              } else {
                onRefresh();
              }
            }}
            disabled={!isImageMode && loading}
            title={isImageMode ? '强制重新拉取最新原图' : '刷新 Artificial Analysis 数据'}
            className="w-8 h-8 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${!isImageMode && loading ? 'animate-spin' : ''}`} />
          </button>

          <a
            href={AA_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="打开 Artificial Analysis 官网原图"
            className="w-8 h-8 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Optional Error Notice */}
      {error && (
        <div className="text-xs px-3 py-2 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-700">
          {error}
        </div>
      )}

      {/* Snapshot Image Mode OR Precision SVG Vertical Column Chart */}
      {isImageMode ? (
        <div className="w-full">
          {activeImageSrc && !imgError ? (
            <div className="relative rounded-2xl border border-slate-100 bg-slate-50/50 overflow-hidden flex items-center justify-center p-2">
              <a
                href={AA_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                title="点击前往 Artificial Analysis 官网查看完整交互表"
                className="block w-full flex justify-center"
              >
                <img
                  src={activeImageSrc}
                  alt="Artificial Analysis Intelligence Index Snapshot"
                  onError={() => setImgError(true)}
                  className="max-h-[305px] w-auto max-w-full object-contain rounded-xl"
                />
              </a>
              {localSnapshot && !resolvedRemoteImageUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearLocalSnapshotImage();
                    setLocalSnapshot(null);
                  }}
                  className="absolute top-2.5 right-2.5 text-[11px] px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 text-slate-500 hover:text-rose-600 transition cursor-pointer shadow-xs"
                >
                  清除本地图
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 px-6 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-400">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-md">
                <div className="text-sm font-medium text-[#121317]">
                  {imgError ? '快照图片加载失败，请检查链接或重试' : '尚未配置每日官网原图快照'}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  你可以把仓库推到 GitHub 开启每日自动抓图（GitHub Actions），再将图片 URL 填入「自定义 → AA 榜单」；或者直接上传你刚从官网下载的 PNG 图片。
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenApiConfig}
                  className="text-xs px-3.5 py-1.5 rounded-full bg-[#121317] text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  填写每日快照 URL
                </button>
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  className="text-xs px-3.5 py-1.5 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  直接上传官网下载的 PNG
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
      <div className="relative w-full">
        {/* Official-style floating hover card */}
        {hoveredModel && (
          <div
            className="pointer-events-none absolute -top-2 z-20 -translate-x-1/2 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl px-4 py-2.5 shadow-[0_12px_32px_-12px_rgba(18,19,23,0.18)] min-w-[230px] transition-all duration-150"
            style={{ left: `${tooltipLeftPct}%` }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="font-semibold text-[13px] text-[#121317] truncate">
                {hoveredModel.name}
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                  hoveredModel.isOpenWeights
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                }`}
              >
                {hoveredModel.isOpenWeights ? 'Open Weights' : 'Proprietary'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {hoveredModel.creator}
            </div>
            <div className="grid grid-cols-3 gap-3 mt-2 pt-2 border-t border-slate-100 font-mono-clean">
              <div>
                <div className="text-[10px] text-slate-400">Index</div>
                <div className="text-xs font-semibold text-[#121317]">
                  {hoveredModel.intelligenceIndex}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Speed</div>
                <div className="text-xs font-semibold text-[#121317]">
                  {hoveredModel.outputTokensPerSecond
                    ? `${hoveredModel.outputTokensPerSecond} t/s`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Price</div>
                <div className="text-xs font-semibold text-[#121317]">
                  {hoveredModel.pricePer1MBlended !== undefined
                    ? `$${hoveredModel.pricePer1MBlended}`
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        )}

        {visibleModels.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">
            当前筛选条件下没有可展示的模型。
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full min-w-[660px] h-auto select-none block"
              role="img"
              aria-label={metricMeta.title}
            >
              <defs>
                {/* Artificial Analysis inspired refined dual-tone gradients */}
                <linearGradient id="aa-bar-proprietary" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#4f46e5" />
                </linearGradient>
                <linearGradient id="aa-bar-proprietary-hover" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#3730a3" />
                </linearGradient>
                <linearGradient id="aa-bar-open" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#14b8a6" />
                  <stop offset="100%" stopColor="#0d9488" />
                </linearGradient>
                <linearGradient id="aa-bar-open-hover" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0d9488" />
                  <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
              </defs>

              {/* Rotated Y-Axis Title */}
              <text
                x={14}
                y={PAD_TOP + PLOT_H / 2}
                textAnchor="middle"
                transform={`rotate(-90, 14, ${PAD_TOP + PLOT_H / 2})`}
                fill="#94a3b8"
                fontSize="11"
                fontWeight="500"
              >
                {metricMeta.yAxisLabel}
              </text>

              {/* Horizontal Gridlines & Y-Axis Ticks */}
              {yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={PAD_LEFT}
                    y1={tick.y}
                    x2={SVG_W - PAD_RIGHT}
                    y2={tick.y}
                    stroke={idx === 0 ? '#cbd5e1' : '#eef2f6'}
                    strokeWidth={idx === 0 ? 1.2 : 1}
                    strokeDasharray={idx === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={PAD_LEFT - 10}
                    y={tick.y + 4}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="11"
                    className="font-mono-clean"
                  >
                    {metric === 'price' ? `$${tick.value}` : tick.value}
                  </text>
                </g>
              ))}

              {/* Bars + Value Labels + Crisp Slanted X-Axis Labels */}
              {visibleModels.map((model, idx) => {
                const val = getMetricValue(model, metric) ?? 0;
                const barH = Math.max(4, (val / maxVal) * PLOT_H);
                const cx = PAD_LEFT + (idx + 0.5) * slotW;
                const barX = cx - barW / 2;
                const barY = BASELINE_Y - barH;
                const isHovered = hoveredIndex === idx;
                const isDimmed = hoveredIndex !== null && !isHovered;

                const fillId = model.isOpenWeights
                  ? isHovered
                    ? 'url(#aa-bar-open-hover)'
                    : 'url(#aa-bar-open)'
                  : isHovered
                    ? 'url(#aa-bar-proprietary-hover)'
                    : 'url(#aa-bar-proprietary)';

                return (
                  <g
                    key={model.id}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    style={{
                      opacity: isDimmed ? 0.38 : 1,
                      transition: 'opacity 140ms ease',
                      cursor: 'pointer',
                    }}
                  >
                    {/* Invisible generous hover hit zone */}
                    <rect
                      x={PAD_LEFT + idx * slotW}
                      y={PAD_TOP}
                      width={slotW}
                      height={SVG_H - PAD_TOP}
                      fill="transparent"
                    />

                    {/* Subtle column hover highlight backdrop */}
                    {isHovered && (
                      <rect
                        x={barX - 5}
                        y={PAD_TOP}
                        width={barW + 10}
                        height={PLOT_H}
                        rx={8}
                        fill="#f1f5f9"
                        opacity={0.7}
                      />
                    )}

                    {/* Value pinned directly above bar center */}
                    <text
                      x={cx}
                      y={barY - 8}
                      textAnchor="middle"
                      fill={isHovered ? '#121317' : '#475569'}
                      fontSize="11.5"
                      fontWeight={isHovered ? '700' : '600'}
                      className="font-mono-clean"
                    >
                      {formatShortValue(val, metric)}
                    </text>

                    {/* Vertical Bar with rounded top */}
                    <path
                      d={roundedTopRectPath(barX, barY, barW, barH, 6)}
                      fill={fillId}
                    />

                    {/* Precision anchored slanted model name */}
                    <text
                      x={cx + 3}
                      y={BASELINE_Y + 13}
                      textAnchor="end"
                      transform={`rotate(-36, ${cx + 3}, ${BASELINE_Y + 13})`}
                      fill={isHovered ? '#121317' : '#475569'}
                      fontSize="11"
                      fontWeight={isHovered ? '600' : '500'}
                    >
                      {shortenModelLabel(model.name)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
      )}

      {/* Footer: Clean AA Dual-Tone Legend + Attribution */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-slate-500">
        {isImageMode ? (
          <span className="text-slate-400">
            {resolvedRemoteImageUrl
              ? '自动按天更新远程官网原图快照（点右上角刷新可立即重载）'
              : '支持 GitHub Actions 每日自动抓图或本地手动上传官网下载的 PNG'}
          </span>
        ) : (
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setFilter(filter === 'proprietary' ? 'all' : 'proprietary')}
            className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
              filter === 'proprietary'
                ? 'text-[#121317] font-semibold'
                : 'text-slate-500 hover:text-[#121317]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-[3px] bg-indigo-500 inline-block" />
            <span>Proprietary</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'open' ? 'all' : 'open')}
            className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
              filter === 'open'
                ? 'text-[#121317] font-semibold'
                : 'text-slate-500 hover:text-[#121317]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-[3px] bg-teal-500 inline-block" />
            <span>Open Weights</span>
          </button>
        </div>
        )}

        <a
          href={AA_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-400 hover:text-[#121317] transition"
        >
          Source: Artificial Analysis (artificialanalysis.ai) ↗
        </a>
      </div>
    </section>
  );
}
