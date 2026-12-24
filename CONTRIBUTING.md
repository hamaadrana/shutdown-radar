# Contributing

## Adding a shutdown

Add a block to `data/shutdowns.json`. Keep the list sorted by date.

```json
{
  "id": "opsgenie",
  "name": "Opsgenie",
  "provider": "Atlassian",
  "kind": "service",
  "date": "2027-04-05",
  "match": ["api.opsgenie.com", "opsgenie-sdk"],
  "replacement": "Jira Service Management",
  "source": "https://www.atlassian.com/software/opsgenie/migration",
  "checked": "2026-12-24",
  "note": "Data you have not moved by then is deleted."
}
```

- `source` has to be the company's own page. News articles and lists like this one are not enough.
- `kind` is `model` or `service`. Model IDs have to match exactly. Services also match subdomains.
- `match` should hold text that only appears when someone really uses it: an API host, a package name, a model ID.
- `replacement` is `null` if the company does not name one.
- Add `"earliest": true` if the page only says "not before" that date.

If there is no exact day yet, open an issue instead and we can add it later.

## Code

There is nothing to install. `npm test` runs everything. Please add a test with a bug fix.
