import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shutdowns } from '../src/data.js';
import { buildMatchers, matchText } from '../src/match.js';

const matchers = buildMatchers(shutdowns);
const found = (text) => matchText(text, matchers).map((h) => h.matched);

test('finds model IDs in the ways people write them', () => {
  assert.deepEqual(found('model="gpt-4o"'), ['gpt-4o']);
  assert.deepEqual(found("model: 'openai/gpt-4o-mini',"), ['gpt-4o-mini']);
  assert.deepEqual(found('MODEL=claude-opus-4-5'), ['claude-opus-4-5']);
  assert.deepEqual(found('We use gpt-4.1.'), ['gpt-4.1']);
  assert.deepEqual(found('ft:gpt-4o-mini-2024-07-18:acme::abc'), ['gpt-4o-mini-2024-07-18']);
});

test('does not confuse a model with a longer name', () => {
  for (const id of ['chatgpt-4o-latest', 'gpt-4o-something-new', 'gpt-realtime-2.1', 'gpt-5.1.2', 'gpt-5-new-thing',
    'gemini-3.1-flash-lite-image', 'my_gpt-4o_wrapper', 'claude-opus-4-5-fast']) {
    assert.deepEqual(found(`"${id}"`), [], id);
  }
});

test('very short model names only count inside quotes', () => {
  assert.deepEqual(found('model="o3"'), ['o3']);
  assert.deepEqual(found("model: 'openai/o1'"), ['o1']);
  assert.deepEqual(found('const o1 = o3 + 1; // o1'), []);
});

test('leaves Bedrock and Google Cloud model IDs alone', () => {
  assert.deepEqual(found('anthropic.claude-opus-4-5-20251101-v1:0'), []);
  assert.deepEqual(found('claude-opus-4-5@20251101'), []);
});

test('finds services by host and package name', () => {
  assert.deepEqual(found('https://eo1abc.m.pipedream.net'), ['m.pipedream.net']);
  assert.deepEqual(found('https://store.lemonsqueezy.com/checkout/buy/1'), ['lemonsqueezy.com']);
  assert.deepEqual(found('"@lemonsqueezy/lemonsqueezy.js": "^4.0.0"'), ['@lemonsqueezy/lemonsqueezy.js']);
  assert.deepEqual(found('https://api.lemonsqueezy.com.example.org'), []);
});

test('reports the line, and one hit per line for repeats', () => {
  const hits = matchText('a\r\nb gpt-4o gpt-4o\r\nc', matchers);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 2);
});

test('skips lines marked with shutdown-radar-ignore', () => {
  assert.deepEqual(found('model="gpt-4o"  # shutdown-radar-ignore'), []);
});
