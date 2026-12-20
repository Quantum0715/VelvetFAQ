import { sanitizeDocumentText } from './security';

export type RagItemKind = 'text' | 'pdf' | 'image';
export type UploadClassification = 'image' | 'pdf' | 'docx' | 'text' | 'unsupported';

export interface RagChunk {
  id: string;
  docId: string;
  docName: string;
  index: number;
  text: string;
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

const STOP_WORDS = new Set([
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'a',
  'an',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'about',
  'as',
  'into',
  'like',
  'through',
  'after',
  'over',
  'between',
  'out',
  'this',
  'that',
  'these',
  'those',
  'what',
  'which',
  'who',
  'whom',
  'where',
  'when',
  'why',
  'how',
  'can',
  'could',
  'should',
  'would',
  'will',
  'just',
  'me',
  'my',
  'your',
  'our',
  'their',
  'it',
  'its',
  'kya',
  'hai',
  'hain',
  'ka',
  'ki',
  'ke',
  'ko',
  'se',
  'mein',
  'batao',
  'baare',
]);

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

  const chunks: RagChunk[] = [];
  let start = 0;
  let index = 1;

  while (start < sanitized.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    let end = Math.min(start + safeChunkSize, sanitized.length);

    if (end < sanitized.length) {
      // Prefer breaking on paragraph, sentence, or whitespace boundary
      const windowStart = Math.max(start + Math.floor(safeChunkSize * 0.55), start);
      const segment = sanitized.slice(windowStart, end);
      const paragraphBreak = segment.lastIndexOf('\n\n');
      const sentenceBreak = Math.max(
        segment.lastIndexOf('. '),
        segment.lastIndexOf('? '),
        segment.lastIndexOf('! '),
        segment.lastIndexOf('\n'),
      );
      const spaceBreak = segment.lastIndexOf(' ');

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
        text: chunkText,
      });
      index += 1;
    }

    if (end >= sanitized.length) break;
    const nextStart = Math.max(end - safeOverlap, start + 1);
    start = nextStart;
  }

  return chunks;
}

export function tokenizeForSearch(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  return matches.filter((token) => !STOP_WORDS.has(token));
}

export function retrieveRelevantChunks(
  query: string,
  items: RagKnowledgeItem[],
  topK = 5,
): RagChunk[] {
  const allChunks = items.flatMap((item) => item.chunks ?? []);
  if (allChunks.length === 0) return [];

  const queryTokens = tokenizeForSearch(query);
  const normalizedQuery = query.trim().toLowerCase();

  if (queryTokens.length === 0) {
    return allChunks.slice(0, topK);
  }

  // Document frequency across chunks for IDF weighting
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
        score += (count / Math.sqrt(Math.max(tokens.length, 1))) * (1 + idf);
      }
      // Partial prefix boost for stemmed/plural variations (e.g. policy/policies)
      if (qToken.length >= 4) {
        for (const [docToken, docCount] of tf.entries()) {
          if (docToken !== qToken && (docToken.startsWith(qToken) || qToken.startsWith(docToken))) {
            score += 0.35 * Math.min(docCount, 3);
          }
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
  // Return up to topK initial chunks distributed across documents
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
