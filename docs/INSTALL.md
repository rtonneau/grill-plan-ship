# Installation

[← README](../README.md)

You need git, Node.js 20+ and an agent: Claude Code 2.1.292+ (for effort on delegated tickets) or Codex. Session branches, pull requests and issues also need the [GitHub CLI](https://cli.github.com/) (`gh`), logged in; without it gps works locally. No other plugin is needed.

## 1. Install the tools

**Windows** (PowerShell; leave out what you already have):

```powershell
winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli Anthropic.ClaudeCode
```

**macOS** ([Homebrew](https://brew.sh)):

```bash
brew install git node gh
```

**Linux:** install git from your package manager, then [Node.js 20+](https://nodejs.org/en/download) and [gh](https://github.com/cli/cli/blob/trunk/docs/install_linux.md). Some distributions package an older Node.js: check with `node --version`.

On macOS and Linux, install Claude Code by following [its setup page](https://code.claude.com/docs/en/setup).

Open a **new terminal** so the commands are found, then log in to GitHub:

```
gh auth login
```

## 2. Add gps to your agent

### Claude Code

In a terminal:

```
claude plugin install grill-plan-ship --marketplace rtonneau/grill-plan-ship
```

Or inside Claude Code, then restart it:

```
/plugin install grill-plan-ship --marketplace rtonneau/grill-plan-ship
```

### Codex

In a terminal:

```
codex plugin marketplace add rtonneau/grill-plan-ship
codex plugin add grill-plan-ship@grill-plan-ship
```

Type `$gps` instead of `/gps` (for example, `$gps start add-dark-mode`). Under `workspace-write`, Codex keeps `.git` read-only, so commits need your approval. ChatGPT web does not provide the local checkout the workflow needs.

To install from a local checkout, or for the desktop app and sandbox details, see the [Windows Codex setup guide](CODEX-SETUP.md).

## 3. Set up a project

On GitHub already: open its folder. Starting from nothing:

```
gh repo create my-project --private --add-readme --clone
cd my-project
```

A local folder that isn't on GitHub yet needs at least one commit first:

```
git init
git add .
git commit -m "first commit"
gh repo create --source . --private --push
```

Then start your agent there and run `/gps init`. It checks git and GitHub, and commits gps's setup after your yes. It is optional: `/gps start` works without it. Without git, gps commits nothing.

## Update

| Agent | Commands |
|---|---|
| Claude Code | `claude plugin marketplace update grill-plan-ship`, then `claude plugin update grill-plan-ship@grill-plan-ship`, and restart |
| Codex | `codex plugin marketplace upgrade grill-plan-ship`, then `codex plugin add grill-plan-ship@grill-plan-ship`, and reopen |

Coming from 2.x: [MIGRATION-3.0.md](MIGRATION-3.0.md).

## Troubleshooting

| Problem | Fix |
|---|---|
| `gh`, `node` or `claude` is not recognized after the install | Open a new terminal |
| `/gps init` says GitHub is off | Run `gh auth status`; check that `git remote get-url origin` is on github.com; then run `/gps config --rescan` |
| git asks who you are when committing | `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"` |
| Codex on Windows: `Filename too long` when adding the marketplace | Fetch only the plugin files: `codex plugin marketplace add rtonneau/grill-plan-ship --sparse .claude-plugin --sparse skills --sparse agents` |
| Anything else | [Open an issue](https://github.com/rtonneau/grill-plan-ship/issues) |
