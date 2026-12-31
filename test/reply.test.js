const test = require('node:test');
const assert = require('node:assert');
require('../public/notes.js');
const notes = globalThis.COMPANY_NOTES;
const read = async (reply) => (await import('../worker/reply.mjs')).readReply({ response: typeof reply === 'string' ? reply : JSON.stringify(reply) }, notes);

test('a good reply keeps its answer, steps and sources', async () => {
  const r = await read({ answer: 'Yes.', steps: ['1. Look it up'], basis: 'notes', sources: ['Warranty'] });
  assert.deepStrictEqual(r, { ok: true, answer: 'Yes.', steps: ['Look it up'], basis: 'notes', sources: ['Warranty'] });
});

test('a section heading counts as its note', async () => {
  assert.deepStrictEqual((await read({ answer: 'Yes.', basis: 'notes', sources: ['Warranty facts'] })).sources, ['Warranty']);
});

test('it cannot claim "from the notes" without a real note', async () => {
  const r = await read({ answer: 'Sure.', basis: 'notes', sources: ['Made Up Note'] });
  assert.strictEqual(r.basis, 'inferred');
  assert.deepStrictEqual(r.sources, []);
});

test('unreadable replies are thrown away', async () => {
  assert.strictEqual(await read('sorry, no JSON here'), null);
  assert.strictEqual(await read({ answer: '' }), null);
});
