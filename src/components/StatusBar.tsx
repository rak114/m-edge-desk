import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ModelCachePayload, ProfileConfig } from '../config/schema';

interface StatusBarProps {
  profile: ProfileConfig;
  modelPayload: ModelCachePayload | null;
  onOpenConfig: (initialTab?: 'general' | 'search' | 'links' | 'aa' | 'json') => void;
}

function formatRelativeAge(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return '刚刚更新';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} 小时前`;
  return `${Math.floor(diffHr / 24)} 天前`;
}

export function StatusBar({ profile, modelPayload, onOpenConfig }: StatusBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const timeStr = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: profile.showClockSeconds ? '2-digit' : undefined,
    hour12: false,
  });

  const dateStr = now.toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  });

  const isLive = modelPayload?.source === 'live';

  return (
    <header className="flex items-center justify-between gap-4 py-1">
      <div className="flex items-baseline gap-3">
        <span className="text-[15px] font-semibold tracking-tight text-[#121317]">
          {profile.title}
        </span>
        <span className="text-xs text-slate-400 font-mono-clean">
          {timeStr} · {dateStr}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenConfig('aa')}
          title={
            isLive
              ? '已连接 Artificial Analysis 官方 API'
              : '当前为示例数据，点击配置免费 API Key'
          }
          className={`text-xs px-3 py-1.5 rounded-full border flex items-center gap-1.5 transition cursor-pointer ${
            isLive
              ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-700 hover:bg-emerald-100/70'
              : 'bg-slate-100/80 border-slate-200/80 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isLive ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
          />
          <span>
            {isLive ? `AA 实时 · ${formatRelativeAge(modelPayload.fetchedAt)}` : '绑定 AA API Key'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenConfig('general')}
          title="自定义配置（快捷键 ,）"
          className="text-xs px-3.5 py-1.5 rounded-full bg-[#121317] text-white hover:bg-[#272a33] flex items-center gap-1.5 transition cursor-pointer shadow-xs"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>自定义</span>
        </button>
      </div>
    </header>
  );
}
