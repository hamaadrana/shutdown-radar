import { readFileSync } from 'node:fs';

const file = new URL('../data/shutdowns.json', import.meta.url);

export const shutdowns = JSON.parse(readFileSync(file, 'utf8'));

/** The most recent day anyone checked a date in the list. */
export const lastChecked = shutdowns.map((s) => s.checked).sort().at(-1);
