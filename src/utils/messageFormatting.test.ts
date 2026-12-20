import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanAiMarkdownFormatting,
  formatReadableMath,
  parseMessageBlocks,
} from './messageFormatting';

test('cleanAiMarkdownFormatting converts ### headings into clean bold headings without hashes', () => {
  const raw = [
    'Hello! Here are the topics:',
    '### 1. What is the Chi-Square Test?',
    '- A statistical test for categorical data.',
    '### 2. Core Formula',
    '\\[',
    '\\chi^2 = \\sum \\frac{(O - E)^2}{E}',
    '\\]',
  ].join('\n');

  const cleaned = cleanAiMarkdownFormatting(raw);
  assert.equal(cleaned.includes('###'), false);
  assert.equal(cleaned.includes('\\['), false);
  assert.equal(cleaned.includes('\\frac'), false);
  assert.ok(cleaned.includes('**1. What is the Chi-Square Test?**'));
  assert.ok(cleaned.includes('**2. Core Formula**'));
  assert.ok(cleaned.includes('χ² = ∑ (O - E)² / E'));
});

test('cleanAiMarkdownFormatting preserves # comments inside fenced code blocks', () => {
  const raw = '```python\n# Keep this comment\nx = 1\n```\n### Outside Heading';
  const cleaned = cleanAiMarkdownFormatting(raw);
  assert.ok(cleaned.includes('# Keep this comment'));
  assert.equal(cleaned.includes('### Outside Heading'), false);
  assert.ok(cleaned.includes('**Outside Heading**'));
});

test('formatReadableMath converts common LaTeX fractions and Greek symbols cleanly', () => {
  assert.equal(
    formatReadableMath('\\[\\chi^2 = \\sum \\frac{(O - E)^2}{E}\\]'),
    'χ² = ∑ (O - E)² / E',
  );
  assert.equal(
    formatReadableMath('\\(\\mu \\pm 1.96 \\times \\sigma\\)'),
    'μ ± 1.96 × σ',
  );
});

test('parseMessageBlocks parses legacy ### headings, LaTeX blocks, lists, and bold section titles cleanly', () => {
  const legacy = [
    '### 1. What is the Chi-Square Test?',
    '- First point',
    '### 2. Core Formula',
    '\\[',
    '\\chi^2 = \\sum \\frac{(O - E)^2}{E}',
    '\\]',
    '1. Step one',
    '2. Step two',
  ].join('\n');

  const blocks = parseMessageBlocks(legacy);
  assert.deepEqual(blocks, [
    { type: 'heading', level: 3, text: '1. What is the Chi-Square Test?' },
    { type: 'list', ordered: false, items: ['First point'] },
    { type: 'heading', level: 3, text: '2. Core Formula' },
    { type: 'formula', text: 'χ² = ∑ (O - E)² / E' },
    { type: 'list', ordered: true, items: ['Step one', 'Step two'] },
  ]);
});
