---
name: git-status
description: "Show the current branch and what has changed in the working tree. Use when asked where things stand, what is uncommitted, or whether the tree is clean."
---

# Git status

Run `git status --short --branch` in the project and report, in a sentence or two:

- the branch, and whether it is ahead of or behind its upstream;
- how many files are modified, staged and untracked, naming them when there are only a few.

If the tree is clean, say so in one line.
