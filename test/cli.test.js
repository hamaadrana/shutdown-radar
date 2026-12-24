import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { run } from '../src/cli.js';

let dir;
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), 'radar-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function file(name, text) {
  mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
  writeFileSync(path.join(dir, name), text);
}

function cli(...args) {
  const out = [];
  const err = [];
  const code = run(args, { print: (s) => out.push(s), printError: (s) => err.push(s) });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('reports what it finds and how long is left', () => {
  file('app.py', 'x = 1\nmodel = "gpt-4o"\n');
  const { code, out } = cli(dir, '--today', '2026-12-24');
  assert.equal(code, 0);
  assert.match(out, /GPT-4o and GPT-4\.1  stops in 21 days, 2027-01-14/);
  assert.match(out, /app\.py:2  gpt-4o/);
});

test('long lists are cut short on screen but not in JSON', () => {
  file('app.py', 'model = "gpt-4o"\n'.repeat(12));
  assert.match(cli(dir).out, /and 2 more/);
  assert.equal(JSON.parse(cli(dir, '--json').out).findings[0].places.length, 12);
});

test('--fail-within only fails when something is close enough', () => {
  file('app.py', 'model = "gpt-4o"');
  assert.equal(cli(dir, '--today', '2026-12-24', '--fail-within', '20').code, 0);
  assert.equal(cli(dir, '--today', '2026-12-24', '--fail-within', '21').code, 1);
  assert.equal(cli(dir, '--today', '2027-06-01', '--fail-within', '0').code, 1);
});

test('says when a shutdown is today or in the past', () => {
  file('app.py', 'model = "gpt-4o"');
  assert.match(cli(dir, '--today', '2027-01-14').out, /stopped today/);
  assert.match(cli(dir, '--today', '2027-01-15').out, /stopped 1 day ago/);
});

test('skips docs, lock files, dependencies, binaries and ignored paths', () => {
  file('README.md', 'gpt-4o');
  file('package-lock.json', 'gpt-4o');
  file('node_modules/a/index.js', 'gpt-4o');
  file('image.bin', 'gpt-4o\0');
  file('old/app.py', 'gpt-4o');
  const { findings } = JSON.parse(cli(dir, '--json', '--ignore', 'old').out);
  assert.deepEqual(findings, []);
  assert.match(cli(dir, '--docs', '--ignore', 'old').out, /README\.md:1/);
});

test('leaves out files that git ignores', () => {
  execFileSync('git', ['init', '-q', dir]);
  file('.gitignore', 'secret.py\n');
  file('secret.py', 'gpt-4o');
  file('new.py', 'gpt-4o');
  const { findings } = JSON.parse(cli(dir, '--json').out);
  assert.deepEqual(findings[0].places.map((p) => p.file), ['new.py']);
});

test('scans a single file', () => {
  file('README.md', 'gpt-4o');
  assert.match(cli(path.join(dir, 'README.md')).out, /1 shutdown in 1 place/);
});

test('warns that Azure has its own dates', () => {
  file('app.py', 'client = AzureOpenAI()\nmodel = "gpt-4o"');
  assert.match(cli(dir).out, /Azure, which sets its own dates/);
});

test('--github escapes file names and points at the repo root', () => {
  file('a,b.py', 'model = "gpt-4o"');
  const { out } = cli(dir, '--github', '--today', '2026-12-24', '--fail-within', '30');
  assert.ok(out.startsWith(`::error file=${path.join(dir, 'a%2Cb.py')},line=1,title=GPT-4o and GPT-4.1::`), out);
});

test('tells you when the list itself is old', () => {
  assert.match(cli(dir, '--today', '2027-12-24').out, /last checked \d+ days ago/);
  assert.doesNotMatch(cli(dir, '--today', '2026-12-24').out, /last checked/);
});

test('bad input exits with 2 and a clear message', () => {
  for (const args of [['--nope'], ['a', 'b'], ['--today', 'soon'], ['--fail-within', '-3'], ['/no/such/path']]) {
    const { code, err } = cli(...args);
    assert.equal(code, 2, args.join(' '));
    assert.ok(err.length > 0);
  }
});
