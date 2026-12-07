import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Run, Skill } from '../types'

const PANE = 'pegboard'
const TITLE = 'Pegboard'
const TAIL_CHARS = 4000
const DESCRIPTION_CHARS = 160

const skills = atom({ plugin: 'pegboard', key: 'skills' } as const, [], {
  shape: 'skills-1',
})
const runs = atom({ plugin: 'pegboard', key: 'runs' } as const, {}, {
  shape: 'runs-2',
})

type Head = { name?: string; description?: string }
type Peg = { category?: string; run?: string[]; cwd?: string }

const unquote = (value: string): string => {
  const text = value.trim()
  const quote = text[0]
  if ((quote === '"' || quote === "'") && text.endsWith(quote) && text.length > 1) {
    return text.slice(1, -1).replace(/\\(["'\\])/g, '$1')
  }

  return text
}

/** The `name` and `description` of a SKILL.md's YAML header, read by line. */
export const parseHead = (text: string): Head => {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (block === null) {
    return {}
  }
  const lines = block[1]!.split(/\r?\n/)
  const head: Head = {}
  for (let i = 0; i < lines.length; i++) {
    const field = /^(name|description):\s*(.*)$/.exec(lines[i]!)
    if (field === null) {
      continue
    }
    let value = field[2]!
    if (/^[>|][+-]?$/.test(value.trim()) || value.trim() === '') {
      // A block scalar, or a value on the lines beneath: take what is indented.
      const parts: string[] = []
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]!)) {
        parts.push(lines[++i]!.trim())
      }
      value = parts.join(' ')
    }
    head[field[1] as 'name' | 'description'] = unquote(value)
  }

  return head
}

/** A skill's pegboard.json, or nothing where it has none or it does not parse. */
export const parsePeg = (text: string): Peg => {
  try {
    const raw: unknown = JSON.parse(text)
    if (typeof raw !== 'object' || raw === null) {
      return {}
    }
    const { category, run, cwd } = raw as Record<string, unknown>
    const peg: Peg = {}
    if (typeof category === 'string' && category.trim() !== '') {
      peg.category = category.trim()
    }
    if (Array.isArray(run) && run.length > 0 && run.every(one => typeof one === 'string')) {
      peg.run = run as string[]
    }
    if (typeof cwd === 'string' && cwd !== '') {
      peg.cwd = cwd
    }

    return peg
  } catch {
    return {}
  }
}

const exists = async ($: EngineInterface, path: string): Promise<boolean> => {
  try {
    return await $.fs.exists(path)
  } catch {
    return false
  }
}

const scanRoot = async (
  $: EngineInterface,
  root: string,
  scope: Skill['scope'],
): Promise<Skill[]> => {
  if (!(await exists($, root))) {
    return []
  }
  const found: Skill[] = []
  for (const entry of await $.fs.list(root)) {
    if (entry.kind !== 'dir' || entry.name.startsWith('.')) {
      continue
    }
    const dir = `${root}/${entry.name}`
    if (!(await exists($, `${dir}/SKILL.md`))) {
      continue
    }
    try {
      const head = parseHead(await $.fs.read(`${dir}/SKILL.md`, { length: 16384 }))
      const peg = (await exists($, `${dir}/pegboard.json`))
        ? parsePeg(await $.fs.read(`${dir}/pegboard.json`))
        : {}
      found.push({
        id: `${scope}:${entry.name}`,
        name: head.name ?? entry.name,
        description: head.description ?? '',
        scope,
        dir,
        category: peg.category ?? 'Skills',
        ...(peg.run ? { run: peg.run } : {}),
        ...(peg.cwd ? { cwd: peg.cwd } : {}),
      })
    } catch {
      // One unreadable skill does not hide the rest.
    }
  }

  return found
}

const rescan = async ($: EngineInterface): Promise<number> => {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  const project = await $.session.root()
  const found = [
    ...(await scanRoot($, `${project}/.claude/skills`, 'project')),
    ...(home ? await scanRoot($, `${home}/.claude/skills`, 'user') : []),
  ].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
  await update($, skills, () => found)

  return found.length
}

/** Records a run's progress, keeping whether the person has its output open. */
const setRun = ($: EngineInterface, id: string, run: Run) =>
  update($, runs, all => ({
    ...all,
    [id]: all[id]?.isShown ? { ...run, isShown: true } : run,
  }))

const toggleOutput = ($: EngineInterface, id: string) =>
  update($, runs, all => {
    const run = all[id]

    return run === undefined ? all : { ...all, [id]: { ...run, isShown: !run.isShown } }
  })

/** Starts the skill's command with no model involved and keeps its tail. */
const runDirect = async ($: EngineInterface, skill: Skill): Promise<void> => {
  if (skill.run === undefined) {
    return
  }
  let tail = ''
  await setRun($, skill.id, { status: 'running', tail })
  try {
    // A skill kept for every project names the one it is run in as ${project}.
    const project = await $.session.root()
    const fill = (text: string) =>
      text.replaceAll('${project}', project).replaceAll('${skill}', skill.dir)
    const child = $.process.spawn({
      argv: skill.run.map(fill),
      cwd: fill(skill.cwd ?? skill.dir),
    })
    const pieces = child[Symbol.asyncIterator]()
    let shownAt = 0
    for (;;) {
      const step = await pieces.next()
      if (step.done) {
        const exitCode = step.value.code
        await setRun($, skill.id, {
          status: exitCode === 0 ? 'done' : 'failed',
          exitCode,
          tail,
        })

        return
      }
      tail = (tail + step.value.text).slice(-TAIL_CHARS)
      if (Date.now() - shownAt > 500) {
        shownAt = Date.now()
        await setRun($, skill.id, { status: 'running', tail })
      }
    }
  } catch (err) {
    await setRun($, skill.id, {
      status: 'failed',
      tail: `${tail}\n${String(err)}`.trim(),
    })
  }
}

const isSkillFile = (path: string): boolean =>
  /[\\/]\.claude[\\/]skills[\\/]/.test(path)

const runLine = (run: Run): string =>
  run.status === 'running'
    ? 'Running...'
    : run.status === 'done'
      ? 'Finished, exit 0'
      : `Failed${run.exitCode == null ? '' : `, exit ${run.exitCode}`}`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'pegboard',
      description: 'Open the pegboard: your skills, each with a button',
    })
    void rescan($).catch(() => undefined)
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'pegboard' }, async $ => {
    const count = await rescan($)
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })

    return {
      text: isPlaced
        ? `Pegboard opened: ${count} skills.`
        : `Pegboard found ${count} skills, but no surface is drawing the panel.`,
    }
  })

  // A skill Claude writes or edits shows up without a press on Refresh.
  // The pegboard only watches: if its own part fails, the tool call goes on.
  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    const ran = await next(e)
    if (isSkillFile(e.file_path)) {
      void rescan($).catch(() => undefined)
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    const ran = await next(e)
    if (isSkillFile(e.file_path)) {
      void rescan($).catch(() => undefined)
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Code, Text } = $.ui.resolve(e)
    const list = await read($, skills)
    const state = await read($, runs)
    const categories = [...new Set(list.map(skill => skill.category))]

    const ask = (skill: Skill) => {
      void $.prompt.submit({
        text: `/${skill.name}`,
        asUser: true,
        consent: `Pressed "Ask Claude" for ${skill.name} on the pegboard`,
      })
    }

    return (
      <Box flexDirection="column">
        <Box>
          <Text dimColor>
            {list.length === 1 ? '1 skill' : `${list.length} skills`}{' '}
          </Text>
          <Button key="refresh" onPress={() => rescan($)}>
            Refresh
          </Button>
        </Box>
        {list.length === 0 && (
          <Text dimColor>
            No skills found in this project's or your own .claude/skills folder.
          </Text>
        )}
        {categories.map(category => (
          <Box flexDirection="column" marginTop={1}>
            <Text bold>{category}</Text>
            {list
              .filter(skill => skill.category === category)
              .map(skill => {
                const run = state[skill.id]
                const about =
                  skill.description.length > DESCRIPTION_CHARS
                    ? `${skill.description.slice(0, DESCRIPTION_CHARS - 1)}…`
                    : skill.description

                return (
                  <Box flexDirection="column" marginTop={1}>
                    <Text>
                      {skill.name} <Text dimColor>{skill.scope}</Text>
                    </Text>
                    {about !== '' && <Text dimColor>{about}</Text>}
                    <Box>
                      <Button
                        key={`ask:${skill.id}`}
                        variant="primary"
                        onPress={() => ask(skill)}
                      >
                        Ask Claude
                      </Button>
                      {skill.run !== undefined && <Text> </Text>}
                      {skill.run !== undefined && (
                        <Button
                          key={`run:${skill.id}`}
                          label={run?.status === 'running' ? 'Running...' : 'Run directly'}
                          onPress={() => {
                            if (run?.status !== 'running') {
                              void runDirect($, skill)
                            }
                          }}
                        />
                      )}
                    </Box>
                    {run !== undefined && (
                      <Box>
                        <Text dimColor>{runLine(run)} </Text>
                        {run.tail !== '' && (
                          <Button
                            key={`output:${skill.id}`}
                            label={run.isShown ? 'Hide output' : 'Show output'}
                            dimColor
                            onPress={() => toggleOutput($, skill.id)}
                          />
                        )}
                      </Box>
                    )}
                    {run?.isShown === true && run.tail !== '' && (
                      <Code source={run.tail} />
                    )}
                  </Box>
                )
              })}
          </Box>
        ))}
      </Box>
    )
  })
}
