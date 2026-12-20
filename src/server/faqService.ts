import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';
import {
  buildFaqSystemInstruction,
  sanitizeAiResponse,
  sanitizeDocumentText,
  validateAndSanitizePrompt,
} from '../utils/security';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_DOCX_BYTES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  chunkDocumentText,
  normalizeImageMime,
  sanitizeFileName,
  type RagSourceRef,
} from '../utils/rag';

export const MODEL_ID = 'gemini-helium';

// Simple sliding-window rate limiter per IP (in-memory, privacy-safe, zero PII logged)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;

let cachedApiKey: string | undefined;
let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

export function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS,
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(clientKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);
  return false;
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingRagChunk {
  docName: string;
  index: number;
  text: string;
}

function isCleanBase64(value: string): boolean {
  return value.length > 0 && /^[A-Za-z0-9+/=]+$/.test(value);
}

export interface ServiceResult<T = Record<string, unknown>> {
  status: number;
  body: T;
}

export function getHealthPayload() {
  return {
    ok: true,
    model: MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
}

export async function handleParseDocument(
  rawBody: unknown,
  clientIp = 'anonymous',
): Promise<ServiceResult> {
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      body: {
        error: 'Too many requests in a short window. Please wait a few seconds before uploading.',
      },
    };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const rawName = typeof body.fileName === 'string' ? body.fileName : 'document.docx';
  const base64Data = typeof body.base64Data === 'string' ? body.base64Data.trim() : '';

  if (!isCleanBase64(base64Data)) {
    return {
      status: 400,
      body: { error: 'Invalid document payload.' },
    };
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_DOCX_BYTES) {
    return {
      status: 400,
      body: { error: 'Document exceeds the 4 MB size limit or is empty.' },
    };
  }

  try {
    const result = await mammoth.extractRawText({ buffer });
    const cleanName = sanitizeFileName(rawName);
    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanText = sanitizeDocumentText(result.value ?? '');
    const chunks = chunkDocumentText(docId, cleanName, cleanText);

    if (chunks.length === 0) {
      return {
        status: 400,
        body: { error: 'No readable text could be extracted from this DOCX file.' },
      };
    }

    return {
      status: 200,
      body: {
        docId,
        docName: cleanName,
        textLength: cleanText.length,
        chunks,
      },
    };
  } catch {
    return {
      status: 400,
      body: {
        error: 'Could not read this DOCX document. Try exporting as PDF, TXT, or Markdown.',
      },
    };
  }
}

export async function handleFaqChat(
  rawBody: unknown,
  clientIp = 'anonymous',
): Promise<ServiceResult> {
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      body: {
        error: 'Too many requests in a short window. Please wait a few seconds before asking again.',
      },
    };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const rawMessage = typeof body.message === 'string' ? body.message : '';
  const validation = validateAndSanitizePrompt(rawMessage);

  if (!validation.allowed) {
    return {
      status: 400,
      body: {
        blocked: true,
        code: validation.code,
        error: validation.reason,
      },
    };
  }

  const ai = getAiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error:
          'Gemini API key is not configured on the server yet. Add GEMINI_API_KEY in Vercel (Project Settings > Environment Variables) or AI Studio Secrets, then redeploy.',
      },
    };
  }

  // Validate and sanitize optional multi-turn history
  const rawHistory: unknown[] = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const safeHistory: IncomingHistoryItem[] = [];

  for (const entry of rawHistory) {
    if (
      entry &&
      typeof entry === 'object' &&
      'role' in entry &&
      'content' in entry &&
      ((entry as IncomingHistoryItem).role === 'user' ||
        (entry as IncomingHistoryItem).role === 'assistant') &&
      typeof (entry as IncomingHistoryItem).content === 'string'
    ) {
      const role = (entry as IncomingHistoryItem).role;
      const content = (entry as IncomingHistoryItem).content.slice(0, 1500);
      if (role === 'user') {
        const histCheck = validateAndSanitizePrompt(content);
        if (histCheck.allowed) {
          safeHistory.push({ role: 'user', content: histCheck.sanitizedText });
        }
      } else {
        const cleanAssistant = sanitizeAiResponse(content);
        if (cleanAssistant) {
          safeHistory.push({ role: 'assistant', content: cleanAssistant });
        }
      }
    }
  }

  // Validate and sanitize optional RAG context (text chunks + PDF/image attachments)
  const rawRag =
    body.ragContext && typeof body.ragContext === 'object'
      ? (body.ragContext as Record<string, unknown>)
      : null;

  const safeChunks: IncomingRagChunk[] = [];
  const safeAttachments: Array<{
    name: string;
    kind: 'pdf' | 'image';
    mimeType: string;
    data: string;
  }> = [];

  if (rawRag) {
    const incomingChunks = Array.isArray(rawRag.chunks) ? rawRag.chunks.slice(0, 6) : [];
    for (const ch of incomingChunks) {
      if (ch && typeof ch === 'object' && 'text' in ch && typeof (ch as { text: unknown }).text === 'string') {
        const rec = ch as { text: string; docName?: unknown; index?: unknown };
        const cleanText = sanitizeDocumentText(rec.text.slice(0, 1400));
        if (cleanText) {
          safeChunks.push({
            docName: sanitizeFileName(
              typeof rec.docName === 'string' ? rec.docName : 'document.txt',
            ),
            index: typeof rec.index === 'number' && rec.index > 0 ? Math.floor(rec.index) : 1,
            text: cleanText,
          });
        }
      }
    }

    const incomingAttachments = Array.isArray(rawRag.attachments)
      ? rawRag.attachments.slice(0, 3)
      : [];
    for (const att of incomingAttachments) {
      if (!att || typeof att !== 'object') continue;
      const rec = att as {
        base64Data?: unknown;
        name?: unknown;
        kind?: unknown;
        mimeType?: unknown;
      };
      if (typeof rec.base64Data !== 'string' || typeof rec.name !== 'string') continue;

      const rawBase64 = rec.base64Data.trim();
      if (!isCleanBase64(rawBase64)) continue;

      const cleanName = sanitizeFileName(rec.name);
      const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);

      if (rec.kind === 'pdf') {
        if (estimatedBytes > 0 && estimatedBytes <= MAX_PDF_BYTES) {
          safeAttachments.push({
            name: cleanName,
            kind: 'pdf',
            mimeType: 'application/pdf',
            data: rawBase64,
          });
        }
      } else if (rec.kind === 'image') {
        const safeMime = normalizeImageMime(
          typeof rec.mimeType === 'string' ? rec.mimeType : '',
          cleanName,
        );
        if (
          ALLOWED_IMAGE_MIMES.has(safeMime) &&
          estimatedBytes > 0 &&
          estimatedBytes <= MAX_IMAGE_BYTES
        ) {
          safeAttachments.push({
            name: cleanName,
            kind: 'image',
            mimeType: safeMime,
            data: rawBase64,
          });
        }
      }
    }
  }

  const hasRagContext = safeChunks.length > 0 || safeAttachments.length > 0;
  const sourcesUsed: RagSourceRef[] = [];
  for (const ch of safeChunks) {
    sourcesUsed.push({
      docName: ch.docName,
      kind: 'text',
      chunkIndex: ch.index,
      snippet: ch.text.slice(0, 140),
    });
  }
  for (const att of safeAttachments) {
    sourcesUsed.push({
      docName: att.name,
      kind: att.kind,
    });
  }

  const ragPromptPrefix =
    safeChunks.length > 0
      ? [
          '<retrieved_knowledge_context>',
          ...safeChunks.map((c) => `[Source: ${c.docName} · Chunk ${c.index}]\n${c.text}`),
          '</retrieved_knowledge_context>',
        ].join('\n\n')
      : '';

  const attachmentReminder =
    safeAttachments.length > 0
      ? `Attached Knowledge Files: ${safeAttachments.map((a) => `${a.name} (${a.kind.toUpperCase()})`).join(', ')}`
      : '';

  const currentUserPromptText = [
    ragPromptPrefix,
    attachmentReminder,
    `User FAQ Question: ${validation.sanitizedText}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  type MultimodalBlock =
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string };

  const currentTurnBlocks: MultimodalBlock[] = [];
  for (const att of safeAttachments) {
    if (att.kind === 'image') {
      currentTurnBlocks.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else {
      currentTurnBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.data,
      });
    }
  }
  currentTurnBlocks.push({
    type: 'text',
    text: hasRagContext ? currentUserPromptText : validation.sanitizedText,
  });

  try {
    const interactionInput =
      safeHistory.length === 0 && !hasRagContext
        ? validation.sanitizedText
        : [
            ...safeHistory.map((item) =>
              item.role === 'user'
                ? {
                    type: 'user_input' as const,
                    content: [{ type: 'text' as const, text: item.content }],
                  }
                : {
                    type: 'model_output' as const,
                    content: [{ type: 'text' as const, text: item.content }],
                  },
            ),
            {
              type: 'user_input' as const,
              content: currentTurnBlocks,
            },
          ];

    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      input: interactionInput as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: buildFaqSystemInstruction(hasRagContext),
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawReply = interaction.output_text ?? '';
    const reply = sanitizeAiResponse(rawReply);

    if (!reply) {
      return {
        status: 502,
        body: {
          error:
            'The AI assistant returned an empty response. Please try rephrasing your question.',
        },
      };
    }

    return {
      status: 200,
      body: {
        reply,
        model: MODEL_ID,
        sourcesUsed,
      },
    };
  } catch (err: unknown) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status: unknown }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to reach the Gemini AI service.';

    if (status === 400 || status === 401 || status === 403) {
      return {
        status,
        body: {
          error:
            'Unable to authenticate with Gemini API. Please check GEMINI_API_KEY in Vercel Environment Variables or AI Studio Secrets.',
        },
      };
    }

    if (status === 429) {
      return {
        status: 429,
        body: {
          error: 'Gemini API rate quota reached. Please wait a moment and try again.',
        },
      };
    }

    return {
      status: 500,
      body: {
        error: `FAQ service error: ${sanitizeAiResponse(message)}`,
      },
    };
  }
}
