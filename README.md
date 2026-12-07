# Pegboard

A panel beside the Claude Code chat that lists your skills and runs one at a press.

Claude Code skills are folders with a `SKILL.md`. They are easy to forget: the only built-in list is the menu that appears when you type `/`. Pegboard draws them as a panel, grouped by category, each with a button. Because the panel reads the skills folders from disk, a skill that Claude adds or removes shows up without any change to Pegboard itself.

Status: early. Built and tried in the VS Code extension and the terminal on Windows.

![Pegboard open beside the Claude Code chat in VS Code](screenshots/vscode.png)

In a terminal session the same panel is drawn as text, to the right of the conversation:

![Pegboard in a Claude Code terminal session](screenshots/text_pegboard.png)

## What it shows

<img src="screenshots/panel.png" alt="The Pegboard panel: skills grouped by category, each with its buttons" width="430">

Pegboard looks in two places:

- `<project>/.claude/skills/` (marked `project`)
- `~/.claude/skills/` (marked `user`)

Every folder there that holds a `SKILL.md` gets a row with its name, its description and an **Ask Claude** button, which submits `/<skill-name>` to the current conversation.

The list is read when the session starts, when you press **Refresh**, when you type `/pegboard`, and after Claude writes or edits a file under a skills folder.

## Running a command directly

Some skills are a fixed command with nothing to decide, such as a build. Add a `pegboard.json` next to the skill's `SKILL.md` and its row gains a **Run directly** button that starts the command with no model involved:

```json
{
  "category": "Build",
  "run": ["powershell", "-File", "build.ps1"],
  "cwd": "C:/dev/myproject"
}
```

| Field | Meaning |
| --- | --- |
| `category` | The heading the skill is listed under. Default: `Skills`. |
| `run` | The command and its arguments. No shell is involved, so name the interpreter yourself. |
| `cwd` | Where the command starts. Default: the skill's own folder. |

In `run` and `cwd`, `${project}` stands for the project the session is in and `${skill}` for the skill's own folder. A skill kept in `~/.claude/skills` uses `"cwd": "${project}"` to act on whichever project you have open.

The row shows whether the command is running and its exit code. The last of its output stays hidden until you press **Show output**.

<img src="screenshots/run-directly.png" alt="git-status after Run directly, with its output shown" width="430">

## Example skills

`examples/skills/` holds five small skills that work in any git project, to try Pegboard with or to copy from:

| Skill | Category | What it does | Run directly |
| --- | --- | --- | --- |
| `git-status` | Git | The branch and what has changed | yes |
| `recent-commits` | Git | The last 15 commits | yes |
| `tidy-branches` | Git | Finds merged local branches and offers to delete them | no |
| `run-tests` | Project | Finds and runs the project's tests, then explains the failures | no |
| `explain-changes` | Project | Describes the uncommitted changes in plain language | no |

To use them, copy the folders you want into `~/.claude/skills/` (or a project's `.claude/skills/`) and press **Refresh**.

## Install

Pegboard is a Claude Code plugin. Pick one of the three ways below. Each takes effect in your next Claude Code session, which opens the panel by itself; if you close it, `/pegboard` opens it again.

### One line

At the prompt of a Claude Code terminal session:

```
/plugin install pegboard --marketplace dicroce/pegboard
```

Answer `y` to add the marketplace, then choose a scope (`user` installs it for all your projects).

The same from any shell:

```
claude plugin install pegboard --marketplace dicroce/pegboard
```

Later versions arrive with `claude plugin update pegboard`.

### Ask Claude to do it

Paste this into Claude Code:

```
Install the Claude Code plugin "pegboard" for me by running:
claude plugin install pegboard --marketplace dicroce/pegboard
Then tell me whether it succeeded and that I need to start a new session to see the panel.
```

Claude will ask your permission before it runs the command.

### From a clone (for working on Pegboard)

An installed plugin runs a copy made at install time. To run your working copy instead, so that an edit loads when you save it, clone the repository and name the folder in the `env` block of `~/.claude/settings.json`:

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "C:/dev/pegboard"
  }
}
```

You can also ask Claude to make that edit: open Claude Code in the clone and say "add this folder to `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block of my `~/.claude/settings.json`, keeping any folders already listed". For a single terminal session, `claude --plugin-dir C:/dev/pegboard` does the same without touching settings.

Use one route at a time: either install Pegboard or load it from a folder, not both.

## Layout

- `.claude-plugin/plugin.json`: the plugin manifest
- `.claude-plugin/marketplace.json`: lets the repository be installed from directly
- `hooks/register.tsx`: all of the code
- `types/index.d.ts`: the shape of the state the panel keeps
- `screenshots/`: the pictures in this file

Check a change with `claude plugin validate .`
