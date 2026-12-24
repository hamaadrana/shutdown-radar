# shutdown-radar

Finds AI models and services in your code that are about to shut down.

OpenAI turns off `gpt-4o` and `gpt-4.1` on 14 January 2027. Lemon Squeezy stops on 31 March and Opsgenie on 5 April. GPT-5 and o3 already went on 11 December. If one of those is buried in a config file, you find out when requests start failing. This tells you before.

![Output for the sample app](docs/output.png)

## Try it

You need Node 20 or newer. Run this in your project:

```sh
npx github:hamaadrana/shutdown-radar
```

It runs on your machine and sends nothing anywhere. It has no dependencies.

## Run it on every pull request

```yaml
name: Shutdown radar
on:
  pull_request:
  schedule:
    - cron: '0 8 * * 1'
jobs:
  radar:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
      - uses: hamaadrana/shutdown-radar@main
        with:
          fail-within: 30
```

The job fails if something in your code stops within 30 days. Anything later shows up as a warning on the line itself.

## Options

| Option | What it does |
|---|---|
| `--fail-within 30` | Exit with code 1 if something stops within 30 days |
| `--ignore path` | Skip a file or folder |
| `--docs` | Scan Markdown files too |
| `--list` | Show every shutdown it knows about |
| `--json` | Print JSON |

To skip one line, put `shutdown-radar-ignore` in a comment on it.

## What it won't catch

- **Names built at runtime.** It looks for text, so `"gpt-" + version` gets past it. `o1` and `o3` are only found inside quotes.
- **Azure, Bedrock and Google Cloud dates.** They run the same models on their own schedules. You get a note when a file mentions Azure, and Bedrock and Google Cloud model IDs are skipped.
- **Shutdowns nobody has added yet.** The dates are in [`data/shutdowns.json`](data/shutdowns.json), each with a link to where it came from and the day it was checked. Google only publishes the earliest possible date for its models, so those are marked.

## Add a shutdown

This is the most useful thing you can send. Add a block to `data/shutdowns.json` with a link to the official notice, run `npm test`, and open a pull request. [CONTRIBUTING.md](CONTRIBUTING.md) has an example.

## Licence

[MIT](LICENSE)
