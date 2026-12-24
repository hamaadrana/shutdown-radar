import path from 'node:path';
import { daysUntil } from './scan.js';

const MAX_PLACES = 10;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function when(days) {
  if (days === 0) return 'today';
  return days < 0 ? `${plural(-days, 'day')} ago` : `in ${plural(days, 'day')}`;
}

export function textReport({ scanned, findings }, { today, lastChecked, color = false }) {
  const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
  const out = [];

  for (const f of findings) {
    const days = daysUntil(f.date, today);
    const tone = days <= 0 ? 31 : days <= 30 ? 33 : 36;
    const verb = days <= 0 ? 'stopped' : 'stops';
    const early = f.earliest ? ' (earliest date)' : '';
    out.push(`${paint(tone, '●')} ${paint(1, f.name)}  ${paint(tone, `${verb} ${when(days)}`)}, ${f.date}${early}`);
    for (const p of f.places.slice(0, MAX_PLACES)) {
      out.push(`    ${p.file}:${p.line}  ${paint(2, p.matched)}`);
    }
    const more = f.places.length - MAX_PLACES;
    if (more > 0) out.push(`    and ${more} more (--json shows them all)`);
    if (f.replacement) out.push(`    Move to: ${f.replacement}`);
    if (f.note) out.push(`    ${f.note}`);
    if (f.places.some((p) => p.azure)) {
      out.push('    Some of these files mention Azure, which sets its own dates.');
    }
    out.push(`    ${paint(2, f.source)}`, '');
  }

  const places = findings.reduce((n, f) => n + f.places.length, 0);
  out.push(
    findings.length === 0
      ? `Nothing found in ${plural(scanned, 'file')}.`
      : `${plural(findings.length, 'shutdown')} in ${plural(places, 'place')}, ${plural(scanned, 'file')} scanned.`,
  );
  const age = daysUntil(today, lastChecked);
  if (age > 45) out.push(`The date list was last checked ${age} days ago. Update shutdown-radar for newer dates.`);
  return out.join('\n');
}

const escapeData = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProp = (s) => escapeData(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

/** Annotations that show up next to the line in a GitHub pull request. */
export function githubReport({ findings }, { today, failWithin, base = '.' }) {
  return findings.flatMap((f) => {
    const days = daysUntil(f.date, today);
    const level = failWithin !== undefined && days <= failWithin ? 'error' : 'warning';
    const move = f.replacement ? ` Move to ${f.replacement}.` : '';
    return f.places.map((p) => {
      const text = `${p.matched} ${days <= 0 ? 'stopped' : 'stops'} ${when(days)} (${f.date}).${move} ${f.source}`;
      return `::${level} file=${escapeProp(path.posix.join(base, p.file))},line=${p.line},title=${escapeProp(f.name)}::${escapeData(text)}`;
    });
  }).join('\n');
}
