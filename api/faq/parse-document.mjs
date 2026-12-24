// src/server/parseCore.ts
import mammoth from "mammoth";

// src/utils/security.ts
var SENSITIVE_INPUT_PATTERNS = [
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bsk-or-v1-[0-9A-Za-z_-]{16,}\b/,
  /\bsk-[0-9A-Za-z_-]{20,}\b/,
  /\bghp_[0-9A-Za-z]{20,}\b/,
  /\b\d{3}-\d{2}-\d{4}\b/,
  // SSN-like pattern
  /\b(?:\d[ -]*?){13,16}\b/,
  // Payment card-like sequence (13-16 digits)
  /\b(my\s+password\s+is|my\s+secret\s+key\s+is|bearer\s+[A-Za-z0-9\-._~+/]+=*)\b/i
];
var OUTPUT_REDACTION_PATTERNS = [
  { pattern: /\bAIza[0-9A-Za-z_-]{16,}\b/g, replacement: "[REDACTED_KEY]" },
  { pattern: /\bsk-or-v1-[0-9A-Za-z_-]{16,}\b/g, replacement: "[REDACTED_KEY]" },
  { pattern: /\bsk-[0-9A-Za-z_-]{16,}\b/g, replacement: "[REDACTED_KEY]" },
  { pattern: /\bghp_[0-9A-Za-z]{16,}\b/g, replacement: "[REDACTED_TOKEN]" },
  { pattern: /\b(GEMINI_API_KEY|OPENROUTER_API_KEY|OPENROUTER_MODEL)\b/g, replacement: "[PROTECTED_CONFIG]" },
  { pattern: /\b(gemini-helium|google\/gemini-2\.5-flash|openrouter\/free)\b/gi, replacement: "[PROTECTED_MODEL]" },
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

// src/utils/nlpPreprocessing.ts
import winkNLP from "wink-nlp";
import model from "wink-eng-lite-web-model";
var EXTRA_FAQ_STOP_WORDS = /* @__PURE__ */ new Set([
  // English conversational filler words
  "please",
  "tell",
  "explain",
  "give",
  "help",
  "need",
  "want",
  "know",
  "using",
  "use",
  // Common Hinglish / Hindi-Romanized FAQ stopwords
  "kya",
  "hai",
  "hain",
  "ka",
  "ki",
  "ke",
  "ko",
  "se",
  "mein",
  "me",
  "par",
  "pe",
  "aur",
  "batao",
  "bataiye",
  "baare",
  "bare",
  "yeh",
  "ye",
  "woh",
  "wo",
  "kaise",
  "kab",
  "kahan",
  "kyun",
  "kar",
  "karo",
  "kr",
  "karna",
  "rahi",
  "raha",
  "hota",
  "hoti",
  "iskaa",
  "iska",
  "iske",
  "isme",
  "usme"
]);
var HIGH_SIGNAL_POS = /* @__PURE__ */ new Set(["NOUN", "PROPN", "VERB", "ADJ", "NUM"]);
var nlpInstance = null;
function getNlpEngine() {
  if (!nlpInstance) {
    nlpInstance = winkNLP(model);
  }
  return nlpInstance;
}
function normalizeLemmaToken(rawLemma) {
  const cleaned = rawLemma.toLowerCase().trim().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  if (cleaned.length < 2) return "";
  return cleaned;
}
function segmentSentencesNlp(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const nlp = getNlpEngine();
  const doc = nlp.readDoc(trimmed);
  const rawSentences = doc.sentences().out();
  return rawSentences.map((s) => s.trim()).filter(Boolean);
}
function preprocessTextWithNlp(text) {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      sentences: [],
      tokens: [],
      lemmas: [],
      keywords: [],
      entities: []
    };
  }
  const nlp = getNlpEngine();
  const doc = nlp.readDoc(trimmed);
  const sentences = doc.sentences().out().map((s) => s.trim()).filter(Boolean);
  const lemmaIts = nlp.its.lemma;
  const tokens = [];
  const lemmas = [];
  const keywordWeights = /* @__PURE__ */ new Map();
  doc.tokens().each((token) => {
    const type = String(token.out(nlp.its.type));
    if (type === "punctuation" || type === "symbol" || type === "tabCRLF") {
      return;
    }
    const rawToken = token.out().trim();
    if (!rawToken) return;
    const normalizedRaw = normalizeLemmaToken(rawToken);
    const rawLemma = String(token.out(lemmaIts) || rawToken);
    const normalizedLemma = normalizeLemmaToken(rawLemma);
    if (!normalizedRaw && !normalizedLemma) return;
    const isStopWord = Boolean(token.out(nlp.its.stopWordFlag)) || EXTRA_FAQ_STOP_WORDS.has(normalizedRaw) || EXTRA_FAQ_STOP_WORDS.has(normalizedLemma);
    if (isStopWord) return;
    const finalLemma = normalizedLemma || normalizedRaw;
    tokens.push(normalizedRaw || finalLemma);
    lemmas.push(finalLemma);
    const pos = String(token.out(nlp.its.pos));
    const weight = HIGH_SIGNAL_POS.has(pos) ? pos === "PROPN" || pos === "NOUN" ? 2 : 1.5 : 1;
    keywordWeights.set(finalLemma, (keywordWeights.get(finalLemma) ?? 0) + weight);
  });
  const keywords = Array.from(keywordWeights.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([word]) => word);
  const rawEntities = doc.entities().out(nlp.its.detail);
  const seenEntities = /* @__PURE__ */ new Set();
  const entities = [];
  for (const ent of rawEntities) {
    const value = typeof ent?.value === "string" ? ent.value.trim() : "";
    const type = typeof ent?.type === "string" ? ent.type.trim() : "";
    if (!value || !type) continue;
    const key = `${type}:${value.toLowerCase()}`;
    if (seenEntities.has(key)) continue;
    seenEntities.add(key);
    entities.push({ value, type });
  }
  return {
    sentences,
    tokens,
    lemmas,
    keywords,
    entities
  };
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
function splitLongSentence(sentence, maxLen, overlap) {
  const pieces = [];
  let start = 0;
  while (start < sentence.length) {
    let end = Math.min(start + maxLen, sentence.length);
    if (end < sentence.length) {
      const spaceIdx = sentence.lastIndexOf(" ", end);
      if (spaceIdx > start + Math.floor(maxLen * 0.5)) {
        end = spaceIdx + 1;
      }
    }
    const slice = sentence.slice(start, end).trim();
    if (slice) pieces.push(slice);
    if (end >= sentence.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return pieces;
}
function chunkDocumentText(docId, docName, rawText, chunkSize = 700, overlap = 120) {
  const safeName = sanitizeFileName(docName);
  const ext = getFileExtension(safeName);
  const prepared = ext === "html" || ext === "htm" ? stripHtmlTags(rawText) : rawText;
  const sanitized = sanitizeDocumentText(prepared).replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!sanitized) return [];
  const safeChunkSize = Math.max(200, chunkSize);
  const safeOverlap = Math.min(Math.max(0, overlap), Math.floor(safeChunkSize / 2));
  const paragraphs = sanitized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const units = [];
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const sentences = segmentSentencesNlp(paragraphs[pIdx]);
    for (const sentence of sentences) {
      if (sentence.length <= safeChunkSize) {
        units.push(sentence);
      } else {
        units.push(...splitLongSentence(sentence, safeChunkSize, safeOverlap));
      }
    }
  }
  const chunks = [];
  let currentUnits = [];
  let currentLen = 0;
  let index = 1;
  const pushChunk = (text) => {
    const cleanChunk = text.trim();
    if (!cleanChunk || chunks.length >= MAX_CHUNKS_PER_DOC) return;
    const nlpMeta = preprocessTextWithNlp(cleanChunk);
    chunks.push({
      id: `${docId}_c${index}`,
      docId,
      docName: safeName,
      index,
      text: cleanChunk,
      keywords: nlpMeta.keywords,
      entities: nlpMeta.entities
    });
    index += 1;
  };
  for (const unit of units) {
    const additionLen = currentUnits.length === 0 ? unit.length : unit.length + 1;
    if (currentUnits.length > 0 && currentLen + additionLen > safeChunkSize) {
      pushChunk(currentUnits.join(" "));
      if (chunks.length >= MAX_CHUNKS_PER_DOC) break;
      const overlapUnits = [];
      let overlapLen = 0;
      for (let i = currentUnits.length - 1; i >= 0; i -= 1) {
        const candidate = currentUnits[i];
        const nextLen = overlapLen === 0 ? candidate.length : overlapLen + 1 + candidate.length;
        if (nextLen > safeOverlap && overlapUnits.length > 0) break;
        if (nextLen <= safeChunkSize - unit.length - 1) {
          overlapUnits.unshift(candidate);
          overlapLen = nextLen;
        } else {
          break;
        }
      }
      currentUnits = [...overlapUnits, unit];
      currentLen = currentUnits.join(" ").length;
    } else {
      currentUnits.push(unit);
      currentLen = currentUnits.join(" ").length;
    }
  }
  if (currentUnits.length > 0 && chunks.length < MAX_CHUNKS_PER_DOC) {
    pushChunk(currentUnits.join(" "));
  }
  return chunks;
}

// src/server/sharedHelpers.ts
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

// src/server/parseCore.ts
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
    const nlpSummary = preprocessTextWithNlp(cleanText);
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
        chunks,
        nlpStats: {
          sentenceCount: nlpSummary.sentences.length,
          topKeywords: nlpSummary.keywords.slice(0, 8),
          entityCount: nlpSummary.entities.length
        }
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

// src/server/vercel/nodeAdapter.ts
function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(payload));
}
function getClientIpFromReq(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0]?.trim() || "anonymous";
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return fwd[0].split(",")[0]?.trim() || "anonymous";
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || "anonymous";
}
async function readJsonBodyFromNodeReq(req) {
  if (req.body !== void 0) {
    if (typeof req.body === "string") {
      return req.body ? JSON.parse(req.body) : {};
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString("utf8");
      return str ? JSON.parse(str) : {};
    }
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

// src/server/vercel/parseDocument.ts
async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }
  let payload;
  try {
    payload = await readJsonBodyFromNodeReq(req);
  } catch {
    sendJson(res, 400, { error: "Invalid JSON request body." });
    return;
  }
  try {
    const result = await handleParseDocument(payload, getClientIpFromReq(req));
    sendJson(res, result.status, result.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document parsing error.";
    sendJson(res, 500, { error: message });
  }
}
export {
  handler as default
};
