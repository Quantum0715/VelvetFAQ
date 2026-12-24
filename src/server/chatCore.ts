import { GoogleGenAI } from '@google/genai';
import {
  buildFaqSystemInstruction,
  sanitizeAiResponse,
  sanitizeDocumentText,
  validateAndSanitizePrompt,
} from '../utils/security';
import { preprocessTextWithNlp } from '../utils/nlpPreprocessing';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  normalizeImageMime,
  sanitizeFileName,
  type RagSourceRef,
} from '../utils/rag';
import {
  DEFAULT_OPENROUTER_MODEL,
  FALLBACK_OPENROUTER_FREE_MODEL,
  MODEL_ID,
} from './healthCore';
import { isCleanBase64, isRateLimited, type ServiceResult } from './sharedHelpers';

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

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingRagChunk {
  docName: string;
  index: number;
  text: string;
}

interface SafeAttachment {
  name: string;
  kind: 'pdf' | 'image';
  mimeType: string;
  data: string;
}

function extractOpenRouterText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const message = (choices[0] as { message?: { content?: unknown } })?.message;
  if (!message) return '';

  if (typeof message.content === 'string') {
    return message.content;
  }
  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (part && typeof part === 'object' && 'text' in part && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('\n')
      .trim();
  }
  return '';
}

async function callOpenRouterModel(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: IncomingHistoryItem[];
  promptText: string;
  attachments: SafeAttachment[];
}): Promise<{ ok: boolean; status: number; reply?: string; error?: string; model: string }> {
  const { apiKey, model, systemInstruction, history, promptText, attachments } = params;

  type OpenRouterContentBlock =
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
    | { type: 'file'; file: { filename: string; file_data: string } };

  const userContent: string | OpenRouterContentBlock[] =
    attachments.length === 0
      ? promptText
      : [
          ...attachments.map((att): OpenRouterContentBlock =>
            att.kind === 'image'
              ? {
                  type: 'image_url',
                  image_url: { url: `data:${att.mimeType};base64,${att.data}` },
                }
              : {
                  type: 'file',
                  file: {
                    filename: att.name,
                    file_data: `data:application/pdf;base64,${att.data}`,
                  },
                },
          ),
          { type: 'text', text: promptText },
        ];

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    { role: 'user', content: userContent },
  ];

  try {
    const referer = process.env.APP_URL?.trim() || 'https://velvet-ms.vercel.app';
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': referer,
        'X-Title': 'VelvetFAQ',
      },
      body: JSON.stringify({
        model,
        messages,
      }),
      signal: AbortSignal.timeout(18_000),
    });

    const rawText = await response.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const apiErrMsg =
        parsed &&
        typeof parsed === 'object' &&
        'error' in parsed &&
        typeof (parsed as { error?: { message?: unknown } }).error?.message === 'string'
          ? (parsed as { error: { message: string } }).error.message
          : `OpenRouter API returned HTTP ${response.status}.`;
      return {
        ok: false,
        status: response.status,
        error: sanitizeAiResponse(apiErrMsg),
        model,
      };
    }

    const reply = sanitizeAiResponse(extractOpenRouterText(parsed));
    if (!reply) {
      return {
        ok: false,
        status: 502,
        error: 'OpenRouter returned an empty response.',
        model,
      };
    }

    const usedModel =
      parsed && typeof parsed === 'object' && 'model' in parsed && typeof (parsed as { model?: unknown }).model === 'string'
        ? (parsed as { model: string }).model
        : model;

    return { ok: true, status: 200, reply, model: usedModel };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Unable to reach OpenRouter API.';
    return {
      ok: false,
      status: 502,
      error: sanitizeAiResponse(message),
      model,
    };
  }
}

async function callOpenRouterWithAutoRetry(params: {
  apiKey: string;
  systemInstruction: string;
  history: IncomingHistoryItem[];
  promptText: string;
  attachments: SafeAttachment[];
}): Promise<ServiceResult> {
  const configuredModel = process.env.OPENROUTER_MODEL?.trim();
  const primaryModel = configuredModel || DEFAULT_OPENROUTER_MODEL;

  const firstAttempt = await callOpenRouterModel({
    ...params,
    model: primaryModel,
  });

  if (firstAttempt.ok && firstAttempt.reply) {
    return {
      status: 200,
      body: {
        reply: firstAttempt.reply,
        model: firstAttempt.model,
        provider: 'openrouter',
      },
    };
  }

  // If no custom OPENROUTER_MODEL was forced and credits/model lookup failed (402/404), retry with OpenRouter's free router
  if (
    !configuredModel &&
    primaryModel !== FALLBACK_OPENROUTER_FREE_MODEL &&
    (firstAttempt.status === 402 || firstAttempt.status === 404)
  ) {
    const freeAttempt = await callOpenRouterModel({
      ...params,
      model: FALLBACK_OPENROUTER_FREE_MODEL,
    });
    if (freeAttempt.ok && freeAttempt.reply) {
      return {
        status: 200,
        body: {
          reply: freeAttempt.reply,
          model: freeAttempt.model,
          provider: 'openrouter',
        },
      };
    }
  }

  if (firstAttempt.status === 401 || firstAttempt.status === 403) {
    return {
      status: firstAttempt.status,
      body: {
        error:
          'Unable to authenticate with OpenRouter API. Please verify OPENROUTER_API_KEY in Vercel Environment Variables or .env.',
      },
    };
  }

  if (firstAttempt.status === 402) {
    return {
      status: 402,
      body: {
        error:
          'OpenRouter account has insufficient credits for this model. Try setting OPENROUTER_MODEL=openrouter/free or adding OpenRouter credits.',
      },
    };
  }

  if (firstAttempt.status === 429) {
    return {
      status: 429,
      body: {
        error: 'OpenRouter API rate quota reached. Please wait a moment and try again.',
      },
    };
  }

  return {
    status: firstAttempt.status >= 400 ? firstAttempt.status : 502,
    body: {
      error: `OpenRouter FAQ service error: ${firstAttempt.error || 'Request failed.'}`,
    },
  };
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
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();

  if (!ai && !openRouterKey) {
    return {
      status: 503,
      body: {
        error:
          'No AI API key is configured on the server yet. Add GEMINI_API_KEY or OPENROUTER_API_KEY in Vercel (Project Settings > Environment Variables) or AI Studio Secrets, then redeploy.',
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
  const safeAttachments: SafeAttachment[] = [];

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

  const queryNlp = hasRagContext ? preprocessTextWithNlp(validation.sanitizedText) : null;
  const nlpKeywordsNote =
    queryNlp && queryNlp.keywords.length > 0
      ? `NLP Focus Terms: ${queryNlp.keywords.slice(0, 8).join(', ')}`
      : '';

  const currentUserPromptText = [
    ragPromptPrefix,
    attachmentReminder,
    nlpKeywordsNote,
    `User FAQ Question: ${validation.sanitizedText}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const effectivePromptText = hasRagContext ? currentUserPromptText : validation.sanitizedText;
  const systemInstruction = buildFaqSystemInstruction(hasRagContext);

  // 1. Primary path: Google Gemini API (gemini-helium)
  let geminiFailure: ServiceResult | null = null;

  if (ai) {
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
      text: effectivePromptText,
    });

    const geminiTimeoutMs = openRouterKey ? 10_000 : 25_000;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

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

      const geminiPromise = ai.interactions.create({
        model: MODEL_ID,
        input: interactionInput as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });
      geminiPromise.catch(() => {});

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error('Gemini request timed out.'));
        }, geminiTimeoutMs);
      });

      const interaction = await Promise.race([geminiPromise, timeoutPromise]);

      const rawReply = interaction.output_text ?? '';
      const reply = sanitizeAiResponse(rawReply);

      if (reply) {
        return {
          status: 200,
          body: {
            reply,
            model: MODEL_ID,
            provider: 'gemini',
            sourcesUsed,
          },
        };
      }

      geminiFailure = {
        status: 502,
        body: {
          error:
            'The AI assistant returned an empty response. Please try rephrasing your question.',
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
        geminiFailure = {
          status,
          body: {
            error:
              'Unable to authenticate with Gemini API. Please check GEMINI_API_KEY in Vercel Environment Variables or AI Studio Secrets.',
          },
        };
      } else if (status === 429) {
        geminiFailure = {
          status: 429,
          body: {
            error: 'Gemini API rate quota reached. Please wait a moment and try again.',
          },
        };
      } else {
        geminiFailure = {
          status: 500,
          body: {
            error: `FAQ service error: ${sanitizeAiResponse(message)}`,
          },
        };
      }
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  // 2. Automatic fallback: OpenRouter API whenever Gemini fails OR Gemini key is absent
  if (openRouterKey) {
    const openRouterRes = await callOpenRouterWithAutoRetry({
      apiKey: openRouterKey,
      systemInstruction,
      history: safeHistory,
      promptText: effectivePromptText,
      attachments: safeAttachments,
    });

    if (openRouterRes.status === 200) {
      return {
        status: 200,
        body: {
          ...openRouterRes.body,
          sourcesUsed,
          fallbackFromGemini: Boolean(geminiFailure),
        },
      };
    }

    return openRouterRes;
  }

  return (
    geminiFailure ?? {
      status: 503,
      body: {
        error:
          'No AI provider succeeded. Configure a valid GEMINI_API_KEY or OPENROUTER_API_KEY.',
      },
    }
  );
}
