// src/server/healthCore.ts
var DEFAULT_OPENROUTER_MODEL = "openrouter/free";
var FREE_OPENROUTER_TEXT_MODELS = [
  "openrouter/free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "particle-ai/particle-1:free",
  "liquid/lfm-3-1.7b:free"
];
var FREE_OPENROUTER_MULTIMODAL_MODELS = [
  "openrouter/free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "particle-ai/particle-1:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"
];
function isFreeOpenRouterModel(modelId) {
  const trimmed = typeof modelId === "string" ? modelId.trim() : "";
  return trimmed === "openrouter/free" || trimmed.endsWith(":free");
}
function resolveActiveOpenRouterModel() {
  const configured = process.env.OPENROUTER_MODEL?.trim();
  if (configured && isFreeOpenRouterModel(configured)) {
    return configured;
  }
  return DEFAULT_OPENROUTER_MODEL;
}
function getFreeOpenRouterCandidateModels(hasAttachments = false) {
  const primary = resolveActiveOpenRouterModel();
  const baseList = hasAttachments ? FREE_OPENROUTER_MULTIMODAL_MODELS : FREE_OPENROUTER_TEXT_MODELS;
  const seen = /* @__PURE__ */ new Set();
  const candidates = [];
  for (const candidate of [primary, ...baseList]) {
    const trimmed = candidate.trim();
    if (!trimmed || !isFreeOpenRouterModel(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    candidates.push(trimmed);
  }
  return candidates;
}
function getHealthPayload() {
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const activeModel = resolveActiveOpenRouterModel();
  return {
    ok: true,
    model: activeModel,
    freeModelsOnly: true,
    fallbackModels: getFreeOpenRouterCandidateModels(false),
    configured: hasOpenRouter,
    providers: {
      openrouter: hasOpenRouter
    }
  };
}

// src/server/vercel/nodeAdapter.ts
function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(payload));
}

// src/server/vercel/health.ts
async function handler(req, res) {
  try {
    if (req.method && req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      sendJson(res, 405, { error: "Method not allowed." });
      return;
    }
    sendJson(res, 200, getHealthPayload());
  } catch (err) {
    const message = err instanceof Error ? err.message : "Health check failed.";
    sendJson(res, 500, { ok: false, error: message });
  }
}
export {
  handler as default
};
