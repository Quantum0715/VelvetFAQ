import winkNLP, { type ItemToken, type ItsFunction } from 'wink-nlp';
import model from 'wink-eng-lite-web-model';

export interface NlpEntity {
  value: string;
  type: string;
}

export interface NlpPreprocessedText {
  sentences: string[];
  tokens: string[];
  lemmas: string[];
  keywords: string[];
  entities: NlpEntity[];
}

const EXTRA_FAQ_STOP_WORDS = new Set([
  // English conversational filler words
  'please',
  'tell',
  'explain',
  'give',
  'help',
  'need',
  'want',
  'know',
  'using',
  'use',
  // Common Hinglish / Hindi-Romanized FAQ stopwords
  'kya',
  'hai',
  'hain',
  'ka',
  'ki',
  'ke',
  'ko',
  'se',
  'mein',
  'me',
  'par',
  'pe',
  'aur',
  'batao',
  'bataiye',
  'baare',
  'bare',
  'yeh',
  'ye',
  'woh',
  'wo',
  'kaise',
  'kab',
  'kahan',
  'kyun',
  'kar',
  'karo',
  'kr',
  'karna',
  'rahi',
  'raha',
  'hota',
  'hoti',
  'iskaa',
  'iska',
  'iske',
  'isme',
  'usme',
]);

const HIGH_SIGNAL_POS = new Set(['NOUN', 'PROPN', 'VERB', 'ADJ', 'NUM']);

let nlpInstance: ReturnType<typeof winkNLP> | null = null;

export function getNlpEngine(): ReturnType<typeof winkNLP> {
  if (!nlpInstance) {
    nlpInstance = winkNLP(model);
  }
  return nlpInstance;
}

function normalizeLemmaToken(rawLemma: string): string {
  const cleaned = rawLemma.toLowerCase().trim().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
  if (cleaned.length < 2) return '';
  return cleaned;
}

export function segmentSentencesNlp(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const nlp = getNlpEngine();
  const doc = nlp.readDoc(trimmed);
  const rawSentences = doc.sentences().out();
  return rawSentences.map((s) => s.trim()).filter(Boolean);
}

export function preprocessTextWithNlp(text: string): NlpPreprocessedText {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      sentences: [],
      tokens: [],
      lemmas: [],
      keywords: [],
      entities: [],
    };
  }

  const nlp = getNlpEngine();
  const doc = nlp.readDoc(trimmed);

  const sentences = doc
    .sentences()
    .out()
    .map((s) => s.trim())
    .filter(Boolean);

  const lemmaIts = nlp.its.lemma as unknown as ItsFunction<string>;
  const tokens: string[] = [];
  const lemmas: string[] = [];
  const keywordWeights = new Map<string, number>();

  doc.tokens().each((token: ItemToken) => {
    const type = String(token.out(nlp.its.type));
    if (type === 'punctuation' || type === 'symbol' || type === 'tabCRLF') {
      return;
    }

    const rawToken = token.out().trim();
    if (!rawToken) return;

    const normalizedRaw = normalizeLemmaToken(rawToken);
    const rawLemma = String(token.out(lemmaIts) || rawToken);
    const normalizedLemma = normalizeLemmaToken(rawLemma);
    if (!normalizedRaw && !normalizedLemma) return;

    const isStopWord =
      Boolean(token.out(nlp.its.stopWordFlag)) ||
      EXTRA_FAQ_STOP_WORDS.has(normalizedRaw) ||
      EXTRA_FAQ_STOP_WORDS.has(normalizedLemma);

    if (isStopWord) return;

    const finalLemma = normalizedLemma || normalizedRaw;
    tokens.push(normalizedRaw || finalLemma);
    lemmas.push(finalLemma);

    const pos = String(token.out(nlp.its.pos));
    const weight = HIGH_SIGNAL_POS.has(pos) ? (pos === 'PROPN' || pos === 'NOUN' ? 2 : 1.5) : 1;
    keywordWeights.set(finalLemma, (keywordWeights.get(finalLemma) ?? 0) + weight);
  });

  const keywords = Array.from(keywordWeights.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([word]) => word);

  const rawEntities = doc.entities().out(nlp.its.detail) as Array<{
    value?: string;
    type?: string;
  }>;
  const seenEntities = new Set<string>();
  const entities: NlpEntity[] = [];

  for (const ent of rawEntities) {
    const value = typeof ent?.value === 'string' ? ent.value.trim() : '';
    const type = typeof ent?.type === 'string' ? ent.type.trim() : '';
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
    entities,
  };
}
