import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { lastChecked, shutdowns } from './data.js';
import { githubReport, textReport, when } from './report.js';
import { daysUntil, scan } from './scan.js';

const HELP = `shutdown-radar: find AI models and services in your code that are about to shut down

Usage: shutdown-radar [path] [options]

  --fail-within <days>  exit with code 1 if something stops within this many days
  --ignore <path>       skip a file or folder (can be used more than once)
  --docs                also scan Markdown and other docs
  --list                show every shutdown in the list, without scanning
  --json                print JSON
  --github              print GitHub Actions annotations
  --today <YYYY-MM-DD>  pretend it is another day
  -h, --help            show this help
  -v, --version         show the version

Add "shutdown-radar-ignore" in a comment to skip one line.`;

const OPTIONS = {
  'fail-within': { type: 'string' }, ignore: { type: 'string', multiple: true, default: [] },
  docs: { type: 'boolean' }, list: { type: 'boolean' }, json: { type: 'boolean' },
  github: { type: 'boolean' }, today: { type: 'string' },
  help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
};

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function run(argv, { print = console.log, printError = console.error, color = false } = {}) {
  const usageError = (message) => (printError(`${message}\nRun with --help to see the options.`), 2);

  let args;
  try {
    args = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (e) {
    return usageError(e.message);
  }
  const { values: o, positionals } = args;

  if (o.help) return print(HELP), 0;
  if (o.version) {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    return print(pkg.version), 0;
  }
  if (positionals.length > 1) return usageError('Give one path at a time.');

  const today = o.today ?? new Date().toISOString().slice(0, 10);
  if (!isDay(today)) return usageError(`--today needs a date like 2027-01-14, got "${today}".`);
  if (o['fail-within'] !== undefined && !/^\d+$/.test(o['fail-within'])) {
    return usageError(`--fail-within needs a number of days, got "${o['fail-within']}".`);
  }
  const failWithin = o['fail-within'] === undefined ? undefined : Number(o['fail-within']);

  if (o.list) {
    if (o.json) return print(JSON.stringify(shutdowns, null, 2)), 0;
    for (const s of shutdowns) print(`${s.date}  ${s.name}  (${when(daysUntil(s.date, today))})`);
    return 0;
  }

  const target = positionals[0] ?? '.';
  if (!existsSync(target)) return usageError(`No such file or folder: ${target}`);
  // GitHub needs paths from the repo root, not from the scanned folder.
  const base = statSync(target).isFile() ? path.dirname(target) : target;
  const result = scan(target, shutdowns, { docs: o.docs, ignore: o.ignore });

  if (o.json) {
    const findings = result.findings.map((f) => ({ ...f, daysLeft: daysUntil(f.date, today) }));
    print(JSON.stringify({ today, scanned: result.scanned, findings }, null, 2));
  } else {
    const annotations = o.github && githubReport(result, { today, failWithin, base });
    if (annotations) print(annotations);
    print(textReport(result, { today, lastChecked, color }));
  }
  const urgent = failWithin !== undefined
    && result.findings.some((f) => daysUntil(f.date, today) <= failWithin);
  return urgent ? 1 : 0;
}
