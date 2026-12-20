// src/server/faqService.ts
import mammoth from "mammoth";
import { GoogleGenAI } from "@google/genai";

// src/utils/rag.ts
var MAX_TEXT_DOC_BYTES = 1 * 1024 * 1024;
var MAX_PDF_BYTES = 5 * 1024 * 1024;
var MAX_IMAGE_BYTES = 4 * 1024 * 1024;
var MAX_DOCX_BYTES = 4 * 1024 * 1024;

// src/server/faqService.ts
var MODEL_ID = "gemini-helium";
function getHealthPayload() {
  return {
    ok: true,
    model: MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY?.trim())
  };
}

// src/server/vercel/health.ts
var SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};
async function GET() {
  try {
    return Response.json(getHealthPayload(), {
      status: 200,
      headers: SECURITY_HEADERS
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Health check failed.";
    return Response.json(
      { ok: false, error: message },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
export {
  GET
};
