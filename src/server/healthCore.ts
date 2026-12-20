export const MODEL_ID = 'gemini-helium';

export function getHealthPayload() {
  return {
    ok: true,
    model: MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
}
