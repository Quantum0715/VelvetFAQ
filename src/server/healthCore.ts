export const MODEL_ID = 'gemini-helium';
export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';
export const FALLBACK_OPENROUTER_FREE_MODEL = 'openrouter/free';

export function getHealthPayload() {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  return {
    ok: true,
    model: MODEL_ID,
    configured: hasGemini || hasOpenRouter,
    providers: {
      gemini: hasGemini,
      openrouter: hasOpenRouter,
    },
  };
}
