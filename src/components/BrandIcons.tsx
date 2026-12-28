import { useState } from 'react';
import { Globe, Search } from 'lucide-react';

function getEdgeFaviconUrl(pageUrl: string, size = 64): string | null {
  try {
    if (
      typeof chrome !== 'undefined' &&
      typeof chrome.runtime !== 'undefined' &&
      typeof chrome.runtime.getURL === 'function'
    ) {
      const faviconUrl = new URL(chrome.runtime.getURL('/_favicon/'));
      faviconUrl.searchParams.set('pageUrl', pageUrl);
      faviconUrl.searchParams.set('size', String(size));
      return faviconUrl.toString();
    }
  } catch {
    // Fallback below
  }
  return null;
}

function buildHighResFaviconCandidates(pageUrl: string): string[] {
  const candidates: string[] = [];
  try {
    const parsed = new URL(pageUrl);
    candidates.push(
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=128`,
    );
    candidates.push(`${parsed.origin}/apple-touch-icon.png`);
  } catch {
    // Ignore malformed URL
  }
  const edgeFav = getEdgeFaviconUrl(pageUrl, 64);
  if (edgeFav) candidates.push(edgeFav);

  return candidates;
}

export function SearchBrandIcon({
  id,
  name,
  urlTemplate,
}: {
  id: string;
  name: string;
  urlTemplate?: string;
}) {
  const key = `${id} ${name}`.toLowerCase();
  const [imgFailed, setImgFailed] = useState(false);

  if (key.includes('google')) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
    );
  }

  if (key.includes('bing')) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="bing-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>
        <path
          fill="url(#bing-grad)"
          d="M5.2 2.5 9.6 4.1v11.6l5.9-3.4-2.8-1.3-1.8-4.3 9.2 3.2v4.6L9.6 21.5 5.2 19V2.5z"
        />
      </svg>
    );
  }

  if (key.includes('github') || key.includes('gh')) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-[#121317]" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
      </svg>
    );
  }

  if (urlTemplate && !imgFailed) {
    const cleanUrl = urlTemplate.replace('{query}', '');
    const fav = getEdgeFaviconUrl(cleanUrl, 32);
    if (fav) {
      return (
        <img
          src={fav}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-4 h-4 shrink-0 rounded-xs object-contain"
        />
      );
    }
  }

  return <Search className="w-4 h-4 shrink-0 text-slate-400" />;
}

/**
 * Local bundled official high-res transparent PNG icons for core AI apps,
 * with automatic high-res favicon cascade for any user-added websites.
 */
export function AIBrandIcon({
  id,
  name,
  url,
  accent,
}: {
  id: string;
  name: string;
  url: string;
  accent: string;
}) {
  const key = `${id} ${name} ${url}`.toLowerCase();
  const candidates = buildHighResFaviconCandidates(url);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [isLowRes, setIsLowRes] = useState(false);

  if (key.includes('chatgpt') || key.includes('openai')) {
    return (
      <img
        src="./icons/brands/chatgpt.png"
        alt="ChatGPT"
        className="w-9 h-9 object-contain select-none"
        draggable={false}
      />
    );
  }

  if (key.includes('gemini')) {
    return (
      <img
        src="./icons/brands/gemini.png"
        alt="Gemini"
        className="w-9 h-9 object-contain select-none"
        draggable={false}
      />
    );
  }

  if (key.includes('deepseek')) {
    return (
      <img
        src="./icons/brands/deepseek.png"
        alt="DeepSeek"
        className="w-9 h-9 object-contain select-none"
        draggable={false}
      />
    );
  }

  const currentSrc = candidates[candidateIdx];
  if (currentSrc) {
    return (
      <img
        src={currentSrc}
        alt={name}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth <= 20 && candidateIdx < candidates.length - 1) {
            setCandidateIdx((prev) => prev + 1);
          } else {
            setIsLowRes(img.naturalWidth <= 24);
          }
        }}
        onError={() => setCandidateIdx((prev) => prev + 1)}
        className={`${
          isLowRes ? 'w-6 h-6' : 'w-9 h-9'
        } rounded-lg object-contain select-none`}
        draggable={false}
      />
    );
  }

  const letter = name.trim().charAt(0).toUpperCase();
  if (letter) {
    return (
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center text-base font-semibold"
        style={{
          backgroundColor: `${accent}14`,
          color: accent,
        }}
      >
        {letter}
      </div>
    );
  }

  return <Globe className="w-7 h-7 text-slate-400" />;
}
