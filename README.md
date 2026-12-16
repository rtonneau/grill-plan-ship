<div align="center">

<img src="docs/banner.png" alt="grill-plan-ship: a city road map where the route runs through start, grill, plan, ship, finish and release, and /gps auto is an express road from start straight to finish." width="100%">

**From a request to a pull request, with your coding agent. A plugin for Claude Code and Codex.**

[![test](https://github.com/rtonneau/grill-plan-ship/actions/workflows/test.yml/badge.svg)](https://github.com/rtonneau/grill-plan-ship/actions/workflows/test.yml)
[![nightly](https://github.com/rtonneau/grill-plan-ship/actions/workflows/nightly.yml/badge.svg)](https://github.com/rtonneau/grill-plan-ship/actions/workflows/nightly.yml)
[![version](https://img.shields.io/github/v/tag/rtonneau/grill-plan-ship?sort=semver&label=version)](CHANGELOG.md)
[![license: MIT](https://img.shields.io/github/license/rtonneau/grill-plan-ship)](LICENSE)
<br>
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](docs/INSTALL.md#claude-code)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-412991)](docs/INSTALL.md#codex)
[![Node.js >= 20](https://img.shields.io/badge/node-%E2%89%A520-339933?logo=node.js&logoColor=white)](package.json)
[![dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen)](package.json)

[Quick start](#quick-start) · [Commands](docs/COMMANDS.md) · [Documentation](#documentation) · [Changelog](CHANGELOG.md)

</div>

---

gps questions you until the design is clear, splits the work into small tickets, commits each one and opens the pull request. You keep the product decisions; the agent does the rest. Every session is saved in your repository, so you can stop and resume at any time.

## Quick start

**1. Install the tools** (leave out what you already have).

Windows, in PowerShell:

```powershell
winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli Anthropic.ClaudeCode
```

macOS or Linux: install git, [Node.js 20+](https://nodejs.org/en/download), the [GitHub CLI](https://cli.github.com/) and [Claude Code](https://code.claude.com/docs/en/setup).

**2. Open a new terminal, log in to GitHub and add gps.**

```
gh auth login
claude plugin install grill-plan-ship --marketplace rtonneau/grill-plan-ship
```

**3. Start Claude Code in a GitHub project.**

```
cd my-project
claude
```

No project yet? Run `gh repo create my-project --private --add-readme --clone` first.

**4. Make your first change**, inside Claude Code.

```
/gps init                  # once per project: checks git and GitHub
/gps start add-dark-mode   # answer the questions, approve the design
/gps plan                  # read the tickets
/gps ship                  # builds them, one commit each, then opens the pull request
```

That's it. Next time, replace `plan` and `ship` with `/gps auto`, which runs both without stopping.

> **Using Codex?** In step 2, run `codex plugin marketplace add rtonneau/grill-plan-ship`, then `codex plugin add grill-plan-ship@grill-plan-ship`. Type `$gps` instead of `/gps`.

Something went wrong? See [troubleshooting](docs/INSTALL.md#troubleshooting).

## How it works

| Step | What happens |
|---|---|
| **start** | The agent sizes the work and questions you until the design is settled |
| **plan** | It splits the design into small, reviewable tickets |
| **ship** | It implements and checks each ticket, one commit per ticket |
| **finish** | It writes the changelog entry and a summary, and opens the pull request (`ship` runs it for you) |
| **release** | When you choose: version, tag and push |

Small changes skip the plan: they are implemented, checked and committed on your current branch, without a pull request. [More about the workflow](docs/WORKFLOW.md).

## Everyday commands

| Command | Use it to |
|---|---|
| `/gps start <name>` | begin a change (`--issue` for a bug report) |
| `/gps auto` | run from where you are to the pull request |
| `/gps status` | see your sessions and the next command |
| `/gps handoff` | save your place before you stop |
| `/gps release` | publish a version |
| `/gps help [question]` | get an answer about gps |

[All commands, with examples](docs/COMMANDS.md).

## Safe by design

gps has no server and no telemetry. It runs on your machine as plain Node.js scripts with no dependencies, using your own git and gh logins. [Everything it runs, writes and sends](docs/SECURITY.md).

## Documentation

| Page | What's in it |
|---|---|
| [Installation](docs/INSTALL.md) | Each system, Codex, updates, troubleshooting |
| [Commands](docs/COMMANDS.md) | Every command, with examples, and the idea backlog |
| [Workflow](docs/WORKFLOW.md) | Sizes, GitHub behavior, parallel sessions, session files, specs |
| [Ship](docs/SHIP.md) | Delegation, reviews, recovery, headless runs |
| [Configuration](docs/CONFIGURATION.md) | Settings, changelog and releases, optional integrations |
| [Security](docs/SECURITY.md) · [Privacy](PRIVACY.md) | What gps runs, writes and sends |
| [Development](docs/DEVELOPMENT.md) · [Architecture](docs/ARCHITECTURE.md) | Working on gps itself |

## Support and license

Questions and bug reports: [GitHub issues](https://github.com/rtonneau/grill-plan-ship/issues). License: [MIT](LICENSE).
