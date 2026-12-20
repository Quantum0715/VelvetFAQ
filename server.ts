import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';
import {
  buildFaqSystemInstruction,
  sanitizeAiResponse,
  sanitizeDocumentText,
  validateAndSanitizePrompt,
} from './src/utils/security.ts';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_DOCX_BYTES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  chunkDocumentText,
  normalizeImageMime,
  sanitizeFileName,
  type RagSourceRef,
} from './src/utils/rag.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Simple sliding-window rate limiter per IP (privacy-safe: stored in memory only, no PII logged)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;

function isRateLimited(clientKey: string): boolean {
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

interface IncomingRagAttachment {
  name: string;
  kind: 'pdf' | 'image';
  mimeType: string;
  base64Data: string;
}

function isCleanBase64(value: string): boolean {
  return value.length > 0 && /^[A-Za-z0-9+/=]+$/.test(value);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-XSS-Protection', '0');
    next();
  });

  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: MODEL_ID,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Extract & chunk DOCX documents safely on the server
  app.post('/api/faq/parse-document', async (req, res) => {
    const clientIp = req.ip || 'anonymous';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests in a short window. Please wait a few seconds before uploading.',
      });
      return;
    }

    const rawName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'document.docx';
    const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';

    if (!isCleanBase64(base64Data)) {
      res.status(400).json({ error: 'Invalid document payload.' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_DOCX_BYTES) {
      res.status(400).json({
        error: 'Document exceeds the 4 MB size limit or is empty.',
      });
      return;
    }

    try {
      const result = await mammoth.extractRawText({ buffer });
      const cleanName = sanitizeFileName(rawName);
      const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanText = sanitizeDocumentText(result.value ?? '');
      const chunks = chunkDocumentText(docId, cleanName, cleanText);

      if (chunks.length === 0) {
        res.status(400).json({
          error: 'No readable text could be extracted from this DOCX file.',
        });
        return;
      }

      res.json({
        docId,
        docName: cleanName,
        textLength: cleanText.length,
        chunks,
      });
    } catch {
      res.status(400).json({
        error: 'Could not read this DOCX document. Try exporting as PDF, TXT, or Markdown.',
      });
    }
  });

  app.post('/api/faq/chat', async (req, res) => {
    const clientIp = req.ip || 'anonymous';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests in a short window. Please wait a few seconds before asking again.',
      });
      return;
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message : '';
    const validation = validateAndSanitizePrompt(rawMessage);

    if (!validation.allowed) {
      res.status(400).json({
        blocked: true,
        code: validation.code,
        error: validation.reason,
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server yet. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    // Validate and sanitize optional multi-turn history
    const rawHistory: unknown[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-10)
      : [];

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
    const rawRag = req.body?.ragContext;
    const safeChunks: IncomingRagChunk[] = [];
    const safeAttachments: Array<{
      name: string;
      kind: 'pdf' | 'image';
      mimeType: string;
      data: string;
    }> = [];

    if (rawRag && typeof rawRag === 'object') {
      const incomingChunks = Array.isArray(rawRag.chunks) ? rawRag.chunks.slice(0, 6) : [];
      for (const ch of incomingChunks) {
        if (ch && typeof ch === 'object' && typeof ch.text === 'string') {
          const cleanText = sanitizeDocumentText(ch.text.slice(0, 1400));
          if (cleanText) {
            safeChunks.push({
              docName: sanitizeFileName(
                typeof ch.docName === 'string' ? ch.docName : 'document.txt',
              ),
              index: typeof ch.index === 'number' && ch.index > 0 ? Math.floor(ch.index) : 1,
              text: cleanText,
            });
          }
        }
      }

      const incomingAttachments = Array.isArray(rawRag.attachments)
        ? rawRag.attachments.slice(0, 3)
        : [];
      for (const att of incomingAttachments) {
        if (
          !att ||
          typeof att !== 'object' ||
          typeof att.base64Data !== 'string' ||
          typeof att.name !== 'string'
        ) {
          continue;
        }
        const rawBase64 = att.base64Data.trim();
        if (!isCleanBase64(rawBase64)) continue;

        const cleanName = sanitizeFileName(att.name);
        const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);

        if (att.kind === 'pdf') {
          if (estimatedBytes > 0 && estimatedBytes <= MAX_PDF_BYTES) {
            safeAttachments.push({
              name: cleanName,
              kind: 'pdf',
              mimeType: 'application/pdf',
              data: rawBase64,
            });
          }
        } else if (att.kind === 'image') {
          const safeMime = normalizeImageMime(
            typeof att.mimeType === 'string' ? att.mimeType : '',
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
            ...safeChunks.map(
              (c) => `[Source: ${c.docName} · Chunk ${c.index}]\n${c.text}`,
            ),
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
        res.status(502).json({
          error: 'The AI assistant returned an empty response. Please try rephrasing your question.',
        });
        return;
      }

      res.json({
        reply,
        model: MODEL_ID,
        sourcesUsed,
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status: unknown }).status)
          : 500;
      const message =
        err instanceof Error ? err.message : 'Unable to reach the Gemini AI service.';

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Unable to authenticate with Gemini API. Please verify your API key in Settings > Secrets.',
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error: 'Gemini API rate quota reached. Please wait a moment and try again.',
        });
        return;
      }

      res.status(500).json({
        error: `FAQ service error: ${sanitizeAiResponse(message)}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VelvetFAQ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
