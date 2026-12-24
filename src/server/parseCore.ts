import mammoth from 'mammoth';
import { sanitizeDocumentText } from '../utils/security';
import { preprocessTextWithNlp } from '../utils/nlpPreprocessing';
import { MAX_DOCX_BYTES, chunkDocumentText, sanitizeFileName } from '../utils/rag';
import { isCleanBase64, isRateLimited, type ServiceResult } from './sharedHelpers';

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
    const nlpSummary = preprocessTextWithNlp(cleanText);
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
        nlpStats: {
          sentenceCount: nlpSummary.sentences.length,
          topKeywords: nlpSummary.keywords.slice(0, 8),
          entityCount: nlpSummary.entities.length,
        },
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
