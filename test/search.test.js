const test = require('node:test');
const assert = require('node:assert');
const { askBrain, tokenize } = require('../src/search.js');
const { linksBetween } = require('../src/graph.js');
const { COMPANY_NOTES: notes, COMPANY_QUESTIONS } = require('../src/notes.js');

test('every suggested question has an answer', () => {
  for (const question of COMPANY_QUESTIONS) assert.ok(askBrain(notes, question), question);
});

test('a how-to question returns the steps', () => {
  const answer = askBrain(notes, 'How do I handle a refund?');
  assert.strictEqual(answer.note, 'SOP Refunds');
  assert.strictEqual(answer.steps, true);
  assert.ok(answer.lines.length > 2);
});

test('asks about a number and gets it from the right year', () => {
  const answer = askBrain(notes, 'What was our profit margin in 2025?');
  assert.strictEqual(answer.note, 'Finances');
  assert.match(answer.lines.join(' '), /14\.0%/);
});

test('says nothing instead of guessing', () => {
  assert.strictEqual(askBrain(notes, 'Who won the world cup?'), null);
  assert.strictEqual(askBrain(notes, 'what is the'), null);
});

test('synonyms and plurals match the words in the notes', () => {
  assert.deepStrictEqual(tokenize('PTO'), tokenize('vacation'));
  assert.deepStrictEqual(tokenize('refunds'), tokenize('refund'));
});

test('an added note can be asked about', () => {
  const more = { ...notes, 'Daily log': '# Daily log\n- 09:30 Parking code: 4471' };
  assert.match(askBrain(more, 'What is the parking code?').lines[0], /4471/);
});

test('links between notes are found', () => {
  const edges = linksBetween({ A: 'see [[b]] and [[Missing]]', B: 'nothing' });
  assert.deepStrictEqual(edges, [['A', 'B']]);
  assert.ok(linksBetween(notes).length > 10);
});
