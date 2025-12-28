import { runAppleScript } from "@raycast/utils";
import type { TerminalApp } from "./types";

/**
 * Escape a string for use inside AppleScript double-quoted strings.
 */
function escapeForAppleScript(str: string): string {
  return str
    .replace(/\\/g, "\\\\") // Escape backslashes first
    .replace(/"/g, '\\"'); // Then escape double quotes
}

/**
 * Build the full Claude command string
 */
export function buildClaudeCommand(
  projectPath: string,
  commandName: string,
  args?: string,
): string {
  const claudeArg = args ? `/${commandName} ${args}` : `/${commandName}`;
  return `cd "${projectPath}" && claude "${claudeArg}"`;
}

/**
 * Run a Claude command in the specified terminal app.
 */
export async function runInTerminal(
  projectPath: string,
  commandName: string,
  terminalApp: TerminalApp,
  args?: string,
): Promise<void> {
  const fullCommand = buildClaudeCommand(projectPath, commandName, args);
  const escapedCommand = escapeForAppleScript(fullCommand);

  switch (terminalApp) {
    case "ghostty":
      await runGhosttyCommand(escapedCommand);
      break;
    case "iterm":
      await runITermCommand(escapedCommand);
      break;
    case "terminal":
      await runTerminalCommand(escapedCommand);
      break;
    case "warp":
      await runWarpCommand(escapedCommand);
      break;
  }
}

async function runGhosttyCommand(command: string): Promise<void> {
  const script = `
    tell application "Ghostty"
      activate
    end tell

    delay 0.2

    tell application "System Events"
      tell process "Ghostty"
        keystroke "t" using command down
        delay 0.2
        keystroke "${command}"
        keystroke return
      end tell
    end tell
  `;

  await runAppleScript(script);
}

async function runITermCommand(command: string): Promise<void> {
  const script = `
    tell application "iTerm"
      activate
      if (count of windows) = 0 then
        create window with default profile
      end if
      tell current window
        create tab with default profile
        tell current session
          write text "${command}"
        end tell
      end tell
    end tell
  `;

  await runAppleScript(script);
}

async function runTerminalCommand(command: string): Promise<void> {
  const script = `
    tell application "Terminal"
      activate
      if (count of windows) = 0 then
        do script "${command}"
      else
        tell application "System Events" to keystroke "t" using command down
        delay 0.2
        do script "${command}" in front window
      end if
    end tell
  `;

  await runAppleScript(script);
}

async function runWarpCommand(command: string): Promise<void> {
  const script = `
    tell application "Warp"
      activate
      delay 0.3
    end tell

    tell application "System Events"
      tell process "Warp"
        keystroke "t" using command down
        delay 0.2
        keystroke "${command}"
        keystroke return
      end tell
    end tell
  `;

  await runAppleScript(script);
}
