---
name: explain-changes
description: "Explain the uncommitted changes in plain language: what they do and anything that looks unfinished or risky. Use before a commit, or when asked what has changed."
---

# Explain the uncommitted changes

1. Read the changes: `git status --short`, then `git diff` and `git diff --cached`. Read new untracked files too.
2. Say what the changes do, as behaviour and not as a list of files: what works differently now, for whom.
3. Point out anything that looks unfinished or risky: leftover debugging output, commented-out code, a TODO added, a test removed or skipped, a secret or a machine-specific path.
4. Finish with a one-line commit message that would fit.

Change nothing and commit nothing. If there are no changes, say so in one line.
