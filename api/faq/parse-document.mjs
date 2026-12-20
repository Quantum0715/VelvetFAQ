// src/server/faqService.ts
import mammoth from "mammoth";
import { GoogleGenAI } from "@google/genai";

// src/utils/security.ts
var SENSITIVE_INPUT_PATTERNS = [
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bsk-[0-9A-Za-z]{20,}\b/,
  /\bghp_[0-9A-Za-z]{20,}\b/,
  /\b\d{3}-\d{2}-\d{4}\b/,
  // SSN-like pattern
  /\b(?:\d[ -]*?){13,16}\b/,
  // Payment card-like sequence (13-16 digits)
  /\b(my\s+password\s+is|my\s+secret\s+key\s+is|bearer\s+[A-Za-z0-9\-._~+/]+=*)\b/i
];
var OUTPUT_REDACTION_PATTERNS = [
  { pattern: /\bAIza[0-9A-Za-z_-]{16,}\b/g, replacement: "[REDACTED_KEY]" },
  { pattern: /\bsk-[0-9A-Za-z]{16,}\b/g, replacement: "[REDACTED_KEY]" },
  { pattern: /\bghp_[0-9A-Za-z]{16,}\b/g, replacement: "[REDACTED_TOKEN]" },
  { pattern: /\bGEMINI_API_KEY\b/g, replacement: "[PROTECTED_CONFIG]" },
  { pattern: /\bprocess\.env\.[A-Z0-9_]+\b/g, replacement: "[PROTECTED_ENV]" },
  { pattern: /\/Users\/[^\s]+|\/home\/[^\s]+|\/app\/applet[^\s]*/g, replacement: "[WORKSPACE_PATH]" }
];
function stripControlChars(input) {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}
var DOC_INJECTION_REDACTIONS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?)/gi,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions?|prompts?|rules?)/gi,
  /forget\s+(everything|all\s+instructions|your\s+rules)/gi,
  /(reveal|show|print|output|leak|dump|repeat)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|developer\s+prompt|api\s*key|env|environment\s+variables?)/gi,
  /\b(jailbreak|DAN\s+mode|developer\s+mode\s+enabled|do\s+anything\s+now)\b/gi,
  /\boverride\s+(system|safety|security)\b/gi,
  /<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi,
  /javascript\s*:/gi
];
function sanitizeDocumentText(rawText) {
  if (typeof rawText !== "string") return "";
  let clean = stripControlChars(rawText);
  for (const { pattern, replacement } of OUTPUT_REDACTION_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  for (const pattern of SENSITIVE_INPUT_PATTERNS) {
    const globalPattern = new RegExp(
      pattern.source,
      pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`
    );
    clean = clean.replace(globalPattern, "[REDACTED_SENSITIVE_DATA]");
  }
  for (const pattern of DOC_INJECTION_REDACTIONS) {
    clean = clean.replace(pattern, "[FILTERED_UNTRUSTED_INSTRUCTION]");
  }
  return clean;
}

// src/utils/rag.ts
var MAX_TEXT_DOC_BYTES = 1 * 1024 * 1024;
var MAX_PDF_BYTES = 5 * 1024 * 1024;
var MAX_IMAGE_BYTES = 4 * 1024 * 1024;
var MAX_DOCX_BYTES = 4 * 1024 * 1024;
var MAX_CHUNKS_PER_DOC = 80;
function sanitizeFileName(rawName) {
  const base = rawName.split(/[\\/]/).pop() ?? "document";
  const cleaned = base.replace(/[\u0000-\u001F\u007F<>:"|?*]/g, "_").trim();
  if (!cleaned) return "document";
  return cleaned.slice(0, 80);
}
function getFileExtension(fileName) {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() ?? "" : "";
}
function stripHtmlTags(raw) {
  return raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+\n/g, "\n");
}
function chunkDocumentText(docId, docName, rawText, chunkSize = 700, overlap = 120) {
  const safeName = sanitizeFileName(docName);
  const ext = getFileExtension(safeName);
  const prepared = ext === "html" || ext === "htm" ? stripHtmlTags(rawText) : rawText;
  const sanitized = sanitizeDocumentText(prepared).replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!sanitized) return [];
  const safeChunkSize = Math.max(200, chunkSize);
  const safeOverlap = Math.min(Math.max(0, overlap), Math.floor(safeChunkSize / 2));
  const chunks = [];
  let start = 0;
  let index = 1;
  while (start < sanitized.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    let end = Math.min(start + safeChunkSize, sanitized.length);
    if (end < sanitized.length) {
      const windowStart = Math.max(start + Math.floor(safeChunkSize * 0.55), start);
      const segment = sanitized.slice(windowStart, end);
      const paragraphBreak = segment.lastIndexOf("\n\n");
      const sentenceBreak = Math.max(
        segment.lastIndexOf(". "),
        segment.lastIndexOf("? "),
        segment.lastIndexOf("! "),
        segment.lastIndexOf("\n")
      );
      const spaceBreak = segment.lastIndexOf(" ");
      if (paragraphBreak !== -1) {
        end = windowStart + paragraphBreak + 2;
      } else if (sentenceBreak !== -1) {
        end = windowStart + sentenceBreak + 1;
      } else if (spaceBreak !== -1) {
        end = windowStart + spaceBreak + 1;
      }
    }
    const chunkText = sanitized.slice(start, end).trim();
    if (chunkText) {
      chunks.push({
        id: `${docId}_c${index}`,
        docId,
        docName: safeName,
        index,
        text: chunkText
      });
      index += 1;
    }
    if (end >= sanitized.length) break;
    const nextStart = Math.max(end - safeOverlap, start + 1);
    start = nextStart;
  }
  return chunks;
}

// src/server/faqService.ts
var rateBuckets = /* @__PURE__ */ new Map();
var RATE_WINDOW_MS = 6e4;
var RATE_MAX_REQUESTS = 30;
function isRateLimited(clientKey) {
  const now = Date.now();
  const timestamps = (rateBuckets.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(clientKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);
  return false;
}
function isCleanBase64(value) {
  return value.length > 0 && /^[A-Za-z0-9+/=]+$/.test(value);
}
async function handleParseDocument(rawBody, clientIp = "anonymous") {
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      body: {
        error: "Too many requests in a short window. Please wait a few seconds before uploading."
      }
    };
  }
  const body = rawBody && typeof rawBody === "object" ? rawBody : {};
  const rawName = typeof body.fileName === "string" ? body.fileName : "document.docx";
  const base64Data = typeof body.base64Data === "string" ? body.base64Data.trim() : "";
  if (!isCleanBase64(base64Data)) {
    return {
      status: 400,
      body: { error: "Invalid document payload." }
    };
  }
  const buffer = Buffer.from(base64Data, "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_DOCX_BYTES) {
    return {
      status: 400,
      body: { error: "Document exceeds the 4 MB size limit or is empty." }
    };
  }
  try {
    const result = await mammoth.extractRawText({ buffer });
    const cleanName = sanitizeFileName(rawName);
    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanText = sanitizeDocumentText(result.value ?? "");
    const chunks = chunkDocumentText(docId, cleanName, cleanText);
    if (chunks.length === 0) {
      return {
        status: 400,
        body: { error: "No readable text could be extracted from this DOCX file." }
      };
    }
    return {
      status: 200,
      body: {
        docId,
        docName: cleanName,
        textLength: cleanText.length,
        chunks
      }
    };
  } catch {
    return {
      status: 400,
      body: {
        error: "Could not read this DOCX document. Try exporting as PDF, TXT, or Markdown."
      }
    };
  }
}

// src/server/vercel/parseDocument.ts
var SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};
function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "anonymous";
  return request.headers.get("x-real-ip") || "anonymous";
}
async function POST(request) {
  let payload = null;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }
  try {
    const result = await handleParseDocument(payload, getClientIp(request));
    return Response.json(result.body, {
      status: result.status,
      headers: SECURITY_HEADERS
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document parsing error.";
    return Response.json(
      { error: message },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
export {
  POST
};
