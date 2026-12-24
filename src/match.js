const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "gpt-4o" must not match inside "gpt-4o-mini", "chatgpt-4o-latest" or "gpt-4o.5".
// A model ID after a dot (Bedrock) or before an @ (Google Cloud) runs on a platform
// that sets its own dates, so those are left alone too.
// "o1" and "o3" are also common variable names, so those only count inside quotes.
const modelPattern = (id) => (id.length < 4
  ? `(?<=['"\`]|openai/)${escape(id)}(?=['"\`])`
  : `(?<![\\w.-])${escape(id)}(?![\\w@-]|\\.\\w)`);

// Hosts can have anything in front ("abc.m.pipedream.net") but must end there.
const servicePattern = (s) => `(?<![\\w-])${escape(s)}(?![\\w-]|\\.\\w)`;

export function buildMatchers(shutdowns) {
  return shutdowns.map((entry) => {
    const pattern = entry.kind === 'model' ? modelPattern : servicePattern;
    // Longest first, so the most specific ID is the one reported.
    const parts = [...entry.match].sort((a, b) => b.length - a.length).map(pattern);
    return { entry, regex: new RegExp(parts.join('|'), 'g') };
  });
}

export function matchText(text, matchers) {
  const hits = [];
  const present = matchers.filter(({ entry }) => entry.match.some((m) => text.includes(m)));
  if (present.length === 0) return hits;

  text.split(/\r?\n/).forEach((line, i) => {
    if (line.includes('shutdown-radar-ignore')) return;
    for (const { entry, regex } of present) {
      const found = new Set([...line.matchAll(regex)].map((m) => m[0]));
      for (const matched of found) hits.push({ entry, matched, line: i + 1 });
    }
  });
  return hits;
}
