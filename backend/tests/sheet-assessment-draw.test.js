import test from 'node:test';
import assert from 'node:assert/strict';
import { drawAssessmentQuestions } from '../src/exam-service.js';
import { parsePublishedQuestions } from '../src/questions.js';

test('each Assessment draws 30 distinct published questions from its bank', () => {
  const rows = Array.from({ length: 80 }, (_, i) => [
    String(i), 'Topic', '1', 'Isian Singkat', 'Question', '', '', '', '', '', '', '', '', '',
    'answer', '', 'Sedang', ['Aktif', 'Published', 'Draft'][i % 3],
  ]);
  const bank = parsePublishedQuestions([[], ...rows]);
  const draws = new Set();
  for (let i = 0; i < 10; i++) {
    const ids = drawAssessmentQuestions(bank).map(q => q.id);
    assert.equal(ids.length, 30);
    assert.equal(new Set(ids).size, 30);
    assert.ok(ids.every(id => Number(id) % 3 !== 2));
    draws.add(ids.sort().join(','));
  }
  assert.ok(draws.size > 1);
  assert.equal(drawAssessmentQuestions(bank.slice(0, 30)).length, 30);
  assert.throws(() => drawAssessmentQuestions(bank.slice(0, 29)), { code: 'EXAM_BANK_INCOMPLETE' });
});
