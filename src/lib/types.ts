export interface Project {
  id: string;
  name: string;
  path: string;
  addedAt: number;
}

export interface ClaudeCommand {
  /** Command name derived from filename (e.g., "review" from review.md) */
  name: string;
  /** Full path to the .md file */
  path: string;
  /** Description extracted from file (first line or frontmatter) */
  description: string;
  /** Whether this is a global or project-specific command */
  scope: "global" | "project";
  /** Keywords for search (extracted from name parts and description) */
  keywords: string[];
}

export type TerminalApp = "ghostty" | "iterm" | "terminal" | "warp";

export interface Preferences {
  terminalApp: TerminalApp;
}

export interface CommandFrequency {
  /** Command identifier (name + scope) */
  commandId: string;
  /** Number of times the command was run */
  count: number;
  /** Last time the command was run (timestamp) */
  lastUsed: number;
}
