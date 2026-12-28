import { z } from 'zod';

export const SearchEngineSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  prefix: z.string().default(''),
  placeholder: z.string().default('Search...'),
  urlTemplate: z
    .string()
    .min(1)
    .refine((v) => v.includes('{query}'), {
      message: 'URL 模板必须包含 {query} 占位符',
    }),
  accent: z.string().default('#3b82f6'),
  hotkey: z.string().max(12).default(''),
  enabled: z.boolean().default(true),
});

export const QuickLinkSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string().default(''),
  url: z.string().url('请输入合法的完整 URL（含 https://）'),
  accent: z.string().default('#3b82f6'),
  badge: z.string().default(''),
  hotkey: z.string().max(12).default(''),
  enabled: z.boolean().default(true),
});

export const ArtificialAnalysisConfigSchema = z.object({
  apiKey: z.string().default(''),
  endpoint: z
    .string()
    .url()
    .default('https://artificialanalysis.ai/api/v2/language/models/free'),
  displayMode: z.enum(['chart', 'image']).default('chart'),
  snapshotImageUrl: z.string().default(''),
  refreshIntervalHours: z.number().min(1).max(168).default(6),
  topN: z.number().min(5).max(30).default(12),
  chartTheme: z.enum(['geek', 'official']).default('official'),
  defaultMetric: z.enum(['intelligence', 'speed', 'price']).default('intelligence'),
  openWeightsFilter: z.enum(['all', 'open', 'proprietary']).default('all'),
});

export const ProfileConfigSchema = z.object({
  title: z.string().default('Edge Deck'),
  subtitle: z.string().default('AI Workspace'),
  accentColor: z.string().default('#3b82f6'),
  backdropStyle: z.enum(['antigravity', 'mesh', 'minimal']).default('antigravity'),
  backgroundImageUrl: z.string().default(''),
  autoReleaseOmnibox: z.boolean().default(true),
  showClockSeconds: z.boolean().default(false),
  openInNewTab: z.boolean().default(false),
  customCss: z.string().default(''),
});

export const EdgeDeckConfigSchema = z.object({
  version: z.number().int().default(2),
  profile: ProfileConfigSchema,
  searchEngines: z.array(SearchEngineSchema).min(1),
  quickLinks: z.array(QuickLinkSchema),
  artificialAnalysis: ArtificialAnalysisConfigSchema,
});

export type SearchEngineConfig = z.infer<typeof SearchEngineSchema>;
export type QuickLinkConfig = z.infer<typeof QuickLinkSchema>;
export type ArtificialAnalysisConfig = z.infer<typeof ArtificialAnalysisConfigSchema>;
export type ProfileConfig = z.infer<typeof ProfileConfigSchema>;
export type EdgeDeckConfig = z.infer<typeof EdgeDeckConfigSchema>;

export interface LLMModelEntry {
  id: string;
  slug: string;
  name: string;
  creator: string;
  creatorSlug: string;
  intelligenceIndex: number;
  codingIndex?: number;
  outputTokensPerSecond?: number;
  pricePer1MBlended?: number;
  pricePer1MInput?: number;
  pricePer1MOutput?: number;
  isOpenWeights: boolean;
  releaseDate?: string;
}

export interface ModelCachePayload {
  source: 'live' | 'fallback';
  fetchedAt: number;
  indexVersion?: string;
  models: LLMModelEntry[];
  endpointUsed?: string;
}
