export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
export const FALLBACK_OPENROUTER_FREE_MODEL = 'openrouter/free';

export const FREE_OPENROUTER_TEXT_MODELS: readonly string[] = [
  'openrouter/free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3.5-lightning:free',
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'particle-ai/particle-1:free',
  'liquid/lfm-3-1.7b:free',
];

export const FREE_OPENROUTER_MULTIMODAL_MODELS: readonly string[] = [
  'openrouter/free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'particle-ai/particle-1:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
];

export function isFreeOpenRouterModel(modelId: string | undefined | null): boolean {
  const trimmed = typeof modelId === 'string' ? modelId.trim() : '';
  return trimmed === 'openrouter/free' || trimmed.endsWith(':free');
}

export function resolveActiveOpenRouterModel(): string {
  const configured = process.env.OPENROUTER_MODEL?.trim();
  if (configured && isFreeOpenRouterModel(configured)) {
    return configured;
  }
  return DEFAULT_OPENROUTER_MODEL;
}

export function getFreeOpenRouterCandidateModels(hasAttachments = false): string[] {
  const primary = resolveActiveOpenRouterModel();
  const baseList = hasAttachments
    ? FREE_OPENROUTER_MULTIMODAL_MODELS
    : FREE_OPENROUTER_TEXT_MODELS;
  const seen = new Set<string>();
  const candidates: string[] = [];

  for (const candidate of [primary, ...baseList]) {
    const trimmed = candidate.trim();
    if (!trimmed || !isFreeOpenRouterModel(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    candidates.push(trimmed);
  }

  return candidates;
}

export function getHealthPayload() {
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const activeModel = resolveActiveOpenRouterModel();
  return {
    ok: true,
    model: activeModel,
    freeModelsOnly: true,
    fallbackModels: getFreeOpenRouterCandidateModels(false),
    configured: hasOpenRouter,
    providers: {
      openrouter: hasOpenRouter,
    },
  };
}
