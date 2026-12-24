import { sanitizeDocumentText } from './security';
import {
  preprocessTextWithNlp,
  segmentSentencesNlp,
  type NlpEntity,
} from './nlpPreprocessing';

export type RagItemKind = 'text' | 'pdf' | 'image';
export type UploadClassification = 'image' | 'pdf' | 'docx' | 'text' | 'unsupported';

export interface RagChunk {
  id: string;
  docId: string;
  docName: string;
  index: number;
  text: string;
  keywords?: string[];
  entities?: NlpEntity[];
}

export interface RagKnowledgeItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: RagItemKind;
  addedAt: number;
  chunks: RagChunk[];
  base64Data?: string;
  previewDataUrl?: string;
  textLength?: number;
}

export interface RagSourceRef {
  docName: string;
  kind: RagItemKind;
  chunkIndex?: number;
  snippet?: string;
}

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export const ALLOWED_TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'yaml',
  'yml',
  'xml',
  'log',
  'html',
  'htm',
]);

export const MAX_TEXT_DOC_BYTES = 1 * 1024 * 1024; // 1 MB
export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_DOCX_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_SESSION_KNOWLEDGE_ITEMS = 6;
export const MAX_CHUNKS_PER_DOC = 80;

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'document';
  const cleaned = base.replace(/[\u0000-\u001F\u007F<>:"|?*]/g, '_').trim();
  if (!cleaned) return 'document';
  return cleaned.slice(0, 80);
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() ?? '' : '';
}

export function classifyUploadFile(fileName: string, mimeType: string): UploadClassification {
  const mime = (mimeType || '').toLowerCase().trim();
  const ext = getFileExtension(fileName);

  if (ALLOWED_IMAGE_MIMES.has(mime) || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    return 'docx';
  }
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    ALLOWED_TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }

  return 'unsupported';
}

export function normalizeImageMime(mimeType: string, fileName: string): string {
  const mime = (mimeType || '').toLowerCase().trim();
  if (mime === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE_MIMES.has(mime)) return mime;

  const ext = getFileExtension(fileName);
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+\n/g, '\n');
}

function splitLongSentence(sentence: string, maxLen: number, overlap: number): string[] {
  const pieces: string[] = [];
  let start = 0;
  while (start < sentence.length) {
    let end = Math.min(start + maxLen, sentence.length);
    if (end < sentence.length) {
      const spaceIdx = sentence.lastIndexOf(' ', end);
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

export function chunkDocumentText(
  docId: string,
  docName: string,
  rawText: string,
  chunkSize = 700,
  overlap = 120,
): RagChunk[] {
  const safeName = sanitizeFileName(docName);
  const ext = getFileExtension(safeName);
  const prepared = ext === 'html' || ext === 'htm' ? stripHtmlTags(rawText) : rawText;
  const sanitized = sanitizeDocumentText(prepared)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!sanitized) return [];

  const safeChunkSize = Math.max(200, chunkSize);
  const safeOverlap = Math.min(Math.max(0, overlap), Math.floor(safeChunkSize / 2));

  // Build NLP-segmented units per paragraph so chunks respect real sentence boundaries
  const paragraphs = sanitized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: string[] = [];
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

  const chunks: RagChunk[] = [];
  let currentUnits: string[] = [];
  let currentLen = 0;
  let index = 1;

  const pushChunk = (text: string) => {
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
      entities: nlpMeta.entities,
    });
    index += 1;
  };

  for (const unit of units) {
    const additionLen = currentUnits.length === 0 ? unit.length : unit.length + 1;

    if (currentUnits.length > 0 && currentLen + additionLen > safeChunkSize) {
      pushChunk(currentUnits.join(' '));
      if (chunks.length >= MAX_CHUNKS_PER_DOC) break;

      // Retain trailing whole-sentence overlap up to safeOverlap characters
      const overlapUnits: string[] = [];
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
      currentLen = currentUnits.join(' ').length;
    } else {
      currentUnits.push(unit);
      currentLen = currentUnits.join(' ').length;
    }
  }

  if (currentUnits.length > 0 && chunks.length < MAX_CHUNKS_PER_DOC) {
    pushChunk(currentUnits.join(' '));
  }

  return chunks;
}

export function tokenizeForSearch(text: string): string[] {
  return preprocessTextWithNlp(text).lemmas;
}

export function retrieveRelevantChunks(
  query: string,
  items: RagKnowledgeItem[],
  topK = 5,
): RagChunk[] {
  const allChunks = items.flatMap((item) => item.chunks ?? []);
  if (allChunks.length === 0) return [];

  const queryNlp = preprocessTextWithNlp(query);
  const queryTokens = queryNlp.lemmas;
  const queryKeywordSet = new Set(queryNlp.keywords);
  const queryEntitySet = new Set(queryNlp.entities.map((e) => e.value.toLowerCase()));
  const normalizedQuery = query.trim().toLowerCase();

  if (queryTokens.length === 0) {
    return allChunks.slice(0, topK);
  }

  // Document frequency across chunks using NLP-lemmatized tokens for IDF weighting
  const docFreq = new Map<string, number>();
  const chunkTokensList = allChunks.map((chunk) => {
    const tokens = tokenizeForSearch(`${chunk.docName} ${chunk.text}`);
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
    return tokens;
  });

  const totalDocs = allChunks.length;

  const scored = allChunks.map((chunk, idx) => {
    const tokens = chunkTokensList[idx];
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }

    let score = 0;
    for (const qToken of queryTokens) {
      const count = tf.get(qToken) ?? 0;
      if (count > 0) {
        const df = docFreq.get(qToken) ?? 1;
        const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
        const posBoost = queryKeywordSet.has(qToken) ? 1.25 : 1;
        score += (count / Math.sqrt(Math.max(tokens.length, 1))) * (1 + idf) * posBoost;
      }
      // Partial prefix boost for compound or domain terms
      if (qToken.length >= 4) {
        for (const [docToken, docCount] of tf.entries()) {
          if (docToken !== qToken && (docToken.startsWith(qToken) || qToken.startsWith(docToken))) {
            score += 0.35 * Math.min(docCount, 3);
          }
        }
      }
    }

    // Boost matching NLP-extracted keywords & named entities on the chunk
    if (chunk.keywords?.length) {
      for (const kw of chunk.keywords) {
        if (queryKeywordSet.has(kw)) {
          score += 0.6;
        }
      }
    }
    if (chunk.entities?.length && queryEntitySet.size > 0) {
      for (const ent of chunk.entities) {
        if (queryEntitySet.has(ent.value.toLowerCase())) {
          score += 1.5;
        }
      }
    }

    const lowerText = chunk.text.toLowerCase();
    if (normalizedQuery.length >= 6 && lowerText.includes(normalizedQuery)) {
      score += 3;
    }

    return { chunk, score };
  });

  const matched = scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.chunk.index - b.chunk.index)
    .slice(0, topK)
    .map((entry) => entry.chunk);

  if (matched.length > 0) {
    return matched;
  }

  // Fallback for broad summary questions ("summarize", "is file ke baare me batao")
  const fallback: RagChunk[] = [];
  const perDocLimit = Math.max(1, Math.ceil(topK / Math.max(1, items.length)));
  for (const item of items) {
    if (item.chunks?.length) {
      fallback.push(...item.chunks.slice(0, perDocLimit));
    }
    if (fallback.length >= topK) break;
  }
  return fallback.slice(0, topK);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
