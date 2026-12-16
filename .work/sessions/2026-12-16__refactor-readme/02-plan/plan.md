# Implementation Plan

**Session:** refactor readme
**Date:** 2026-12-16T12:51:27.276Z

## Strategy

Create the detail pages first, so nothing is lost, then cut the README down to the first-contact page and repoint the links that targeted it.

## Tickets Overview

- **Ticket 1:** Move the README's detail into seven docs pages.
- **Ticket 2:** Rewrite the README around a zero-friction quick start and repoint links.

## Sequencing Rationale

The short README links to the pages, so they must exist first.

## Risks & Mitigation

- **Risk:** Details lost or links broken in the move → **Mitigation:** compare the old README's lines with the new pages and run a relative link and anchor check.
- **Risk:** A quick start command that fails for a newcomer → **Mitigation:** use only commands checked live or against their CLI help.

## Assumptions

- winget IDs Git.Git, OpenJS.NodeJS.LTS, GitHub.cli and Anthropic.ClaudeCode stay valid (checked with winget show).
