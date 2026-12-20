import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNewSession,
  addMessageToSession,
  renameSession,
  togglePinSession,
  deleteSession,
  sortAndFilterSessions,
  deriveSessionTitle,
} from './chatStorage';

test('derives concise session title from first user prompt', () => {
  assert.equal(deriveSessionTitle('How does prompt security work?'), 'How does prompt security work?');
  const long = 'Can you explain in complete detail how VelvetFAQ validates user prompts before sending them to the Gemini model?';
  assert.equal(deriveSessionTitle(long).length <= 44, true);
  assert.equal(deriveSessionTitle(long).endsWith('...'), true);
});

test('adds messages and updates session title automatically on first user turn', () => {
  const s1 = createNewSession('New FAQ Session', 1000);
  const updated = addMessageToSession([s1], s1.id, {
    id: 'm1',
    role: 'user',
    content: 'What AI model powers VelvetFAQ?',
    timestamp: 2000,
  });

  assert.equal(updated[0].messages.length, 1);
  assert.equal(updated[0].title, 'What AI model powers VelvetFAQ?');
  assert.equal(updated[0].updatedAt, 2000);
});

test('renames, pins, filters, and deletes sessions cleanly', () => {
  const s1 = createNewSession('Billing FAQ', 1000);
  const s2 = createNewSession('Security Architecture', 2000);
  let list = [s1, s2];

  list = renameSession(list, s1.id, 'Pricing & Plans FAQ');
  assert.equal(list[0].title, 'Pricing & Plans FAQ');

  list = togglePinSession(list, s1.id);
  const sorted = sortAndFilterSessions(list, '');
  assert.equal(sorted[0].id, s1.id);

  const filtered = sortAndFilterSessions(list, 'security');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, s2.id);

  const remaining = deleteSession(list, s1.id);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, s2.id);
});
