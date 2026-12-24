import { execFileSync } from 'node:child_process';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { buildMatchers, matchText } from './match.js';

const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'vendor', 'dist', 'build', 'coverage', 'target', 'tmp', 'log',
  '.next', '.nuxt', '.venv', 'venv', '__pycache__',
]);
const SKIP_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'Gemfile.lock',
  'poetry.lock', 'uv.lock', 'Pipfile.lock', 'composer.lock', 'Cargo.lock', 'go.sum',
]);
const DOCS = /\.(md|mdx|rst|adoc)$/i;
const MAX_BYTES = 1024 * 1024;

function gitFiles(root) {
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-C', root, 'ls-files', '-coz', '--exclude-standard'],
      { encoding: 'utf8', maxBuffer: 256 * MAX_BYTES, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    return out.split('\0').filter(Boolean);
  } catch {
    return null; // not a git repo, or git is not installed
  }
}

function walk(root, dir = '') {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((item) => {
    const rel = path.join(dir, item.name);
    if (item.isDirectory()) return SKIP_DIRS.has(item.name) ? [] : walk(root, rel);
    return item.isFile() ? [rel] : [];
  });
}

function wanted(rel, { docs, ignore }) {
  const parts = rel.split(/[\\/]/);
  const name = parts.at(-1);
  if (parts.slice(0, -1).some((p) => SKIP_DIRS.has(p))) return false;
  if (SKIP_FILES.has(name) || /\.min\.(js|css)$/.test(name)) return false;
  if (!docs && DOCS.test(name)) return false;
  const unix = parts.join('/');
  return !ignore.some((i) => unix === i || unix.startsWith(i.replace(/\/$/, '') + '/'));
}

function readText(file) {
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.size > MAX_BYTES) return null;
    const buf = readFileSync(file);
    return buf.subarray(0, 8000).includes(0) ? null : buf.toString('utf8');
  } catch {
    return null; // deleted since git listed it, or unreadable
  }
}

export function scan(target, shutdowns, { docs = false, ignore = [] } = {}) {
  const matchers = buildMatchers(shutdowns);
  const single = lstatSync(target).isFile();
  const root = single ? path.dirname(target) : target;
  const files = single
    ? [path.basename(target)]
    : (gitFiles(root) ?? walk(root)).filter((f) => wanted(f, { docs, ignore }));

  const findings = new Map();
  let scanned = 0;
  for (const rel of files) {
    const text = readText(path.join(root, rel));
    if (text === null) continue;
    scanned += 1;
    for (const { entry, matched, line } of matchText(text, matchers)) {
      if (!findings.has(entry.id)) findings.set(entry.id, { ...entry, places: [] });
      const azure = entry.provider === 'OpenAI' && /azure/i.test(text);
      findings.get(entry.id).places.push({
        file: rel.split(path.sep).join('/'), line, matched, ...(azure && { azure }),
      });
    }
  }
  return { scanned, findings: [...findings.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}

export function daysUntil(date, today) {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
}
