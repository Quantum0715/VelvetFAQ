// src/server/healthCore.ts
var MODEL_ID = "gemini-helium";
function getHealthPayload() {
  return {
    ok: true,
    model: MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY?.trim())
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
