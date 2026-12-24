import test from 'node:test';
import assert from 'node:assert/strict';
import { preprocessTextWithNlp, segmentSentencesNlp } from './nlpPreprocessing';

test('segmentSentencesNlp splits sentences cleanly without breaking decimals or abbreviations', () => {
  const text = 'Enterprise uptime is 99.95% per Dr. Smith. Billing refunds take 14 days! Any questions?';
  const sentences = segmentSentencesNlp(text);
  assert.equal(sentences.length, 3);
  assert.equal(sentences[0], 'Enterprise uptime is 99.95% per Dr. Smith.');
  assert.equal(sentences[1], 'Billing refunds take 14 days!');
  assert.equal(sentences[2], 'Any questions?');
});

test('preprocessTextWithNlp lemmatizes inflected forms and removes English and Hinglish stopwords', () => {
  const result = preprocessTextWithNlp(
    'The customers were asking about refunded annual subscriptions kya hai?',
  );
  assert.equal(result.lemmas.includes('the'), false);
  assert.equal(result.lemmas.includes('kya'), false);
  assert.equal(result.lemmas.includes('hai'), false);
  assert.ok(result.lemmas.includes('customer'));
  assert.ok(result.lemmas.includes('ask'));
  assert.ok(result.lemmas.includes('refund'));
  assert.ok(result.lemmas.includes('annual'));
  assert.ok(result.lemmas.includes('subscription'));
});

test('preprocessTextWithNlp extracts ranked POS keywords and named entities', () => {
  const result = preprocessTextWithNlp(
    'On Dec 24, 2026, VelvetFAQ guaranteed 99.95% uptime for enterprise clusters.',
  );
  assert.ok(result.keywords.length > 0);
  assert.ok(
    result.entities.some((e) => e.type === 'DATE' || e.type === 'PERCENT'),
    'Expected DATE or PERCENT entity extraction',
  );
});
