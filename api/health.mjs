// src/server/healthCore.ts
var DEFAULT_OPENROUTER_MODEL = "google/gemini-2.5-flash";
function getHealthPayload() {
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const activeModel = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  return {
    ok: true,
    model: activeModel,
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
