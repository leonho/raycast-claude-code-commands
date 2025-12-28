import { homedir } from "os";
import { join, basename, relative, dirname } from "path";
import { readFile } from "fs/promises";
import fg from "fast-glob";
import type { ClaudeCommand } from "./types";

const GLOBAL_COMMANDS_DIR = join(homedir(), ".claude", "commands");

/**
 * Extract description from a command .md file
 * Uses first non-empty line as description
 */
async function extractDescription(filePath: string): Promise<string> {
  try {
    const content = await readFile(filePath, "utf-8");
    const lines = content.split("\n");

    for (const line of lines) {
      const trimmed = line.trim();
      // Skip empty lines and markdown headers
      if (trimmed && !trimmed.startsWith("#")) {
        // Truncate long descriptions
        return trimmed.length > 100 ? trimmed.slice(0, 97) + "..." : trimmed;
      }
    }

    return "No description";
  } catch {
    return "No description";
  }
}

/**
 * Build command name from file path relative to commands directory.
 * - Root level: review.md → "review"
 * - Subdirectory: git/commit-log.md → "git:commit-log"
 */
function buildCommandName(filePath: string, commandsDir: string): string {
  const relativePath = relative(commandsDir, filePath);
  const dir = dirname(relativePath);
  const name = basename(filePath, ".md");

  if (dir === ".") {
    return name;
  }

  // Replace path separators with colons for nested commands
  const prefix = dir.replace(/[/\\]/g, ":");
  return `${prefix}:${name}`;
}

/**
 * Extract keywords from command name and description for search.
 * "git:commit-log-to-pbcopy" → ["git", "commit", "log", "to", "pbcopy"]
 */
function extractKeywords(name: string, description: string): string[] {
  const keywords = new Set<string>();

  // Split name by colons and hyphens
  const nameParts = name.split(/[:\-_]+/).filter(Boolean);
  nameParts.forEach((part) => keywords.add(part.toLowerCase()));

  // Extract words from description (alphanumeric only, min 3 chars)
  const descWords = description
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3);
  descWords.forEach((word) => keywords.add(word));

  return Array.from(keywords);
}

/**
 * Scan a directory for Claude command .md files
 */
async function scanDirectory(
  dir: string,
  scope: "global" | "project",
): Promise<ClaudeCommand[]> {
  try {
    const pattern = join(dir, "**/*.md");
    const files = await fg(pattern, {
      onlyFiles: true,
      ignore: ["**/node_modules/**"],
    });

    const commands = await Promise.all(
      files.map(async (filePath) => {
        const name = buildCommandName(filePath, dir);
        const description = await extractDescription(filePath);
        const keywords = extractKeywords(name, description);

        return {
          name,
          path: filePath,
          description,
          scope,
          keywords,
        } satisfies ClaudeCommand;
      }),
    );

    return commands;
  } catch {
    return [];
  }
}

/**
 * Scan for all Claude commands (global + project-specific)
 * Project commands override global commands with the same name
 */
export async function scanCommands(
  projectPath?: string,
): Promise<ClaudeCommand[]> {
  const globalCommands = await scanDirectory(GLOBAL_COMMANDS_DIR, "global");

  if (!projectPath) {
    return globalCommands;
  }

  const projectCommandsDir = join(projectPath, ".claude", "commands");
  const projectCommands = await scanDirectory(projectCommandsDir, "project");

  // Project commands override global commands with same name
  const globalCommandsMap = new Map(globalCommands.map((c) => [c.name, c]));
  const projectCommandNames = new Set(projectCommands.map((c) => c.name));

  const filteredGlobalCommands = globalCommands.filter(
    (c) => !projectCommandNames.has(c.name),
  );

  return [...projectCommands, ...filteredGlobalCommands];
}

/**
 * Get the global commands directory path
 */
export function getGlobalCommandsDir(): string {
  return GLOBAL_COMMANDS_DIR;
}

/**
 * Get the project commands directory path
 */
export function getProjectCommandsDir(projectPath: string): string {
  return join(projectPath, ".claude", "commands");
}
