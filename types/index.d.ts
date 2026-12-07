export type Skill = {
  /** Unique across scopes: `<scope>:<folder name>`. */
  id: string
  /** The `name` in SKILL.md's header, or the folder's name. */
  name: string
  description: string
  scope: 'user' | 'project'
  /** The skill's folder, absolute. */
  dir: string
  /** From pegboard.json; "Skills" when it names none. */
  category: string
  /** From pegboard.json: the command a direct run starts, no shell. */
  run?: string[]
  /** From pegboard.json: where a direct run starts; the skill's folder when absent. */
  cwd?: string
}

export type Run = {
  status: 'running' | 'done' | 'failed'
  exitCode?: number | null
  /** The last of what the command wrote. */
  tail: string
  /** True while the person has the output open in the row; absent, hidden. */
  isShown?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    pegboard: {
      skills: Shaped<Skill[]>
      runs: Shaped<Record<string, Run>>
    }
  }
}
