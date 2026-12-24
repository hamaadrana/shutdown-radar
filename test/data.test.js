import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shutdowns } from '../src/data.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

test('every entry has what the report needs', () => {
  for (const s of shutdowns) {
    assert.match(s.id, /^[a-z0-9.-]+$/, s.id);
    assert.ok(s.name && s.provider, `${s.id}: name and provider`);
    assert.ok(['model', 'service'].includes(s.kind), `${s.id}: kind`);
    assert.match(s.date, DAY, `${s.id}: date`);
    assert.match(s.checked, DAY, `${s.id}: checked`);
    assert.ok(s.source.startsWith('https://'), `${s.id}: source must be an https link`);
    assert.ok(s.match.length > 0, `${s.id}: match`);
  }
});

test('ids and match strings are never used twice', () => {
  const ids = shutdowns.map((s) => s.id);
  const strings = shutdowns.flatMap((s) => s.match);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(strings).size, strings.length);
});

test('entries are sorted by date', () => {
  const dates = shutdowns.map((s) => s.date);
  assert.deepEqual(dates, [...dates].sort());
});

test('no replacement is itself on the list with the same or an earlier date', () => {
  const dateOf = new Map(shutdowns.flatMap((s) => s.match.map((m) => [m, s.date])));
  for (const s of shutdowns) {
    for (const r of (s.replacement ?? '').split(' or ')) {
      const date = dateOf.get(r);
      assert.ok(!date || date > s.date, `${s.id}: ${r} stops on ${date}`);
    }
  }
});
