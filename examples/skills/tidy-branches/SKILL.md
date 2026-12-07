---
name: tidy-branches
description: "Find local git branches that are already merged and offer to delete them. Use when asked to clean up, prune or tidy branches."
---

# Tidy branches

1. Run `git fetch --prune`, then work out the default branch (`main` or `master`).
2. List the local branches already merged into it: `git branch --merged <default>`. Leave out the default branch and the one checked out.
3. Show the list with each branch's last commit date and ask which to delete. Delete nothing before the person answers.
4. Delete the chosen ones with `git branch -d`, which refuses a branch that is not fully merged. Never use `-D`, and never delete a remote branch.
5. Report what was deleted and what was kept.

If nothing is merged, say so and stop.
