import {
  ArtificialAnalysisConfig,
  LLMModelEntry,
  ModelCachePayload,
} from '../config/schema';
import { FALLBACK_MODELS } from '../data/fallbackModels';
import { loadModelCache, saveModelCache } from './storage';

const OPEN_WEIGHT_KEYWORDS = [
  'deepseek',
  'qwen',
  'llama',
  'mistral',
  'mixtral',
  'gemma',
  'phi-',
  'kimi',
  'glm',
  'yi-',
  'internlm',
  'command-r',
  'gpt-oss',
  'nemotron',
  'olmo',
];

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function asString(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined;
}

function inferOpenWeights(raw: Record<string, unknown>, name: string, creator: string): boolean {
  const explicitBool =
    raw.open_weights ?? raw.is_open_weights ?? raw.openWeights ?? raw.isOpenWeights;
  if (typeof explicitBool === 'boolean') return explicitBool;

  const license = asString(raw.license)?.toLowerCase() ?? '';
  if (license.includes('open') || license.includes('apache') || license.includes('mit')) {
    return true;
  }
  if (license.includes('proprietary') || license.includes('closed')) {
    return false;
  }

  const haystack = `${name} ${creator}`.toLowerCase();
  return OPEN_WEIGHT_KEYWORDS.some((kw) => haystack.includes(kw));
}

function normalizeModelRecord(item: unknown): LLMModelEntry | null {
  const raw = asRecord(item);
  if (!raw) return null;

  const name = asString(raw.name) ?? asString(raw.model_name);
  if (!name) return null;

  const creatorObj = asRecord(raw.model_creator) ?? asRecord(raw.creator);
  const creator =
    asString(creatorObj?.name) ?? asString(raw.creator_name) ?? asString(raw.provider) ?? 'Other';
  const creatorSlug =
    asString(creatorObj?.slug) ?? creator.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const evaluations = asRecord(raw.evaluations);
  const indices = asRecord(raw.indices);
  const pricing = asRecord(raw.pricing);
  const perfV3 = asRecord(raw.performance_v3) ?? asRecord(raw.performance);

  const intelligenceIndex =
    asNumber(evaluations?.artificial_analysis_intelligence_index) ??
    asNumber(evaluations?.intelligence_index) ??
    asNumber(indices?.artificial_analysis_intelligence_index) ??
    asNumber(indices?.intelligence_index) ??
    asNumber(raw.artificial_analysis_intelligence_index) ??
    asNumber(raw.intelligence_index);

  if (intelligenceIndex === undefined || intelligenceIndex <= 0) {
    return null;
  }

  const codingIndex =
    asNumber(evaluations?.artificial_analysis_coding_index) ??
    asNumber(indices?.coding_index) ??
    asNumber(raw.coding_index);

  const outputTokensPerSecond =
    asNumber(perfV3?.mean_output_tokens_per_second) ??
    asNumber(perfV3?.median_output_tokens_per_second) ??
    asNumber(raw.median_output_tokens_per_second) ??
    asNumber(raw.mean_output_tokens_per_second);

  const pricePer1MInput =
    asNumber(pricing?.price_1m_input_tokens) ?? asNumber(raw.price_1m_input_tokens);
  const pricePer1MOutput =
    asNumber(pricing?.price_1m_output_tokens) ?? asNumber(raw.price_1m_output_tokens);
  const pricePer1MBlended =
    asNumber(pricing?.price_1m_blended_3_to_1) ??
    asNumber(raw.price_1m_blended_3_to_1) ??
    (pricePer1MInput !== undefined && pricePer1MOutput !== undefined
      ? Number(((pricePer1MInput * 3 + pricePer1MOutput) / 4).toFixed(2))
      : undefined);

  const slug =
    asString(raw.slug) ??
    asString(raw.id) ??
    name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    id: asString(raw.id) ?? slug,
    slug,
    name,
    creator,
    creatorSlug,
    intelligenceIndex: Number(intelligenceIndex.toFixed(1)),
    codingIndex: codingIndex !== undefined ? Number(codingIndex.toFixed(1)) : undefined,
    outputTokensPerSecond:
      outputTokensPerSecond !== undefined ? Math.round(outputTokensPerSecond) : undefined,
    pricePer1MBlended,
    pricePer1MInput,
    pricePer1MOutput,
    isOpenWeights: inferOpenWeights(raw, name, creator),
    releaseDate: asString(raw.release_date),
  };
}

async function fetchEndpointJson(url: string, apiKey: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${res.statusText || 'Request failed'})`);
  }

  const json = await res.json();
  const root = asRecord(json);
  if (!root) {
    throw new Error('Unexpected API response format');
  }
  return root;
}

export async function fetchArtificialAnalysisModels(
  config: ArtificialAnalysisConfig,
  options?: { forceRefresh?: boolean },
): Promise<{ payload: ModelCachePayload; error?: string }> {
  const apiKey = config.apiKey.trim();
  const cached = await loadModelCache();
  const ttlMs = config.refreshIntervalHours * 60 * 60 * 1000;

  if (!apiKey) {
    return {
      payload: {
        source: 'fallback',
        fetchedAt: Date.now(),
        indexVersion: 'Demo Snapshot',
        models: FALLBACK_MODELS,
      },
    };
  }

  if (
    !options?.forceRefresh &&
    cached &&
    cached.source === 'live' &&
    cached.models.length > 0 &&
    Date.now() - cached.fetchedAt < ttlMs
  ) {
    return { payload: cached };
  }

  const candidateEndpoints = Array.from(
    new Set([
      config.endpoint.trim(),
      'https://artificialanalysis.ai/api/v2/language/models/free',
      'https://artificialanalysis.ai/api/v2/data/llms/models',
    ]),
  ).filter(Boolean);

  let lastError = 'Unknown error';

  for (const endpoint of candidateEndpoints) {
    try {
      const root = await fetchEndpointJson(endpoint, apiKey);
      const list = Array.isArray(root.data)
        ? root.data
        : Array.isArray(root.models)
          ? root.models
          : [];

      const normalized = list
        .map(normalizeModelRecord)
        .filter((m): m is LLMModelEntry => m !== null)
        .sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);

      if (normalized.length === 0) {
        throw new Error('接口返回成功但未解析到包含 Intelligence Index 的模型记录');
      }

      const indexVersionRaw = root.intelligence_index_version;
      const indexVersion =
        indexVersionRaw !== undefined && indexVersionRaw !== null
          ? `v${String(indexVersionRaw)}`
          : undefined;

      const payload: ModelCachePayload = {
        source: 'live',
        fetchedAt: Date.now(),
        indexVersion,
        models: normalized,
        endpointUsed: endpoint,
      };
      await saveModelCache(payload);
      return { payload };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  if (cached && cached.models.length > 0) {
    return {
      payload: cached,
      error: `在线刷新失败（已展示本地缓存）：${lastError}`,
    };
  }

  return {
    payload: {
      source: 'fallback',
      fetchedAt: Date.now(),
      indexVersion: 'Demo Snapshot',
      models: FALLBACK_MODELS,
    },
    error: `请求 Artificial Analysis API 失败（已回退演示数据）：${lastError}`,
  };
}
