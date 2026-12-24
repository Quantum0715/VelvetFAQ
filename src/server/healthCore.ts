export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';
export const FALLBACK_OPENROUTER_FREE_MODEL = 'openrouter/free';

export function getHealthPayload() {
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const activeModel = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  return {
    ok: true,
    model: activeModel,
    configured: hasOpenRouter,
    providers: {
      openrouter: hasOpenRouter,
    },
  };
}
