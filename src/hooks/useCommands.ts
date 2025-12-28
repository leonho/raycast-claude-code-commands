import { usePromise } from "@raycast/utils";
import { scanCommands } from "../lib/command-scanner";
import type { ClaudeCommand } from "../lib/types";

export interface UseCommandsReturn {
  commands: ClaudeCommand[];
  globalCommands: ClaudeCommand[];
  projectCommands: ClaudeCommand[];
  isLoading: boolean;
  error: Error | undefined;
  revalidate: () => void;
}

export function useCommands(projectPath?: string): UseCommandsReturn {
  const { data, isLoading, error, revalidate } = usePromise(
    async (path?: string) => {
      return scanCommands(path);
    },
    [projectPath],
  );

  const commands = data ?? [];
  const globalCommands = commands.filter((c) => c.scope === "global");
  const projectCommands = commands.filter((c) => c.scope === "project");

  return {
    commands,
    globalCommands,
    projectCommands,
    isLoading,
    error,
    revalidate,
  };
}
