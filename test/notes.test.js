const test = require('node:test');
const assert = require('node:assert');
require('../public/notes.js');
const { COMPANY_NOTES: notes, COMPANY_PEOPLE: people } = globalThis;

test('every [[link]] goes to a real note', () => {
  for (const [name, body] of Object.entries(notes)) {
    for (const [, target] of body.matchAll(/\[\[([^\]]+)\]\]/g)) assert.ok(notes[target], name + ' links to missing note ' + target);
  }
});

test('contact details can never reach a real person', () => {
  for (const p of people) {
    assert.match(p.email, /@juniperbay\.example$/);
    assert.match(p.phone, /^\(555\) 555-01\d\d$/);
  }
});

test('everyone named in Who Does What is in the directory', () => {
  for (const line of notes['Who Does What'].split('\n').filter((l) => l.startsWith('- '))) {
    assert.ok(people.some((p) => line.includes(p.name)), line);
  }
});
