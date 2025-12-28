import { LocalStorage } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import type { CommandFrequency, ClaudeCommand } from "../lib/types";

const FREQUENCY_STORAGE_KEY = "command-frequency";
const MIN_COUNT_FOR_FREQUENT = 2;
const MAX_FREQUENT_COMMANDS = 5;

function getCommandId(command: ClaudeCommand): string {
  return `${command.scope}:${command.name}`;
}

async function loadFrequencies(): Promise<Record<string, CommandFrequency>> {
  const stored = await LocalStorage.getItem<string>(FREQUENCY_STORAGE_KEY);
  if (!stored) return {};
  try {
    return JSON.parse(stored);
  } catch {
    return {};
  }
}

async function saveFrequencies(
  frequencies: Record<string, CommandFrequency>,
): Promise<void> {
  await LocalStorage.setItem(
    FREQUENCY_STORAGE_KEY,
    JSON.stringify(frequencies),
  );
}

export interface UseCommandFrequencyReturn {
  /** Record command usage */
  recordUsage: (command: ClaudeCommand) => Promise<void>;
  /** Get frequently used commands sorted by usage */
  getFrequentCommands: (commands: ClaudeCommand[]) => ClaudeCommand[];
  /** Check if a command is frequently used */
  isFrequent: (command: ClaudeCommand) => boolean;
  /** Loading state */
  isLoading: boolean;
}

export function useCommandFrequency(): UseCommandFrequencyReturn {
  const { data: frequencies, mutate, isLoading } = usePromise(loadFrequencies);

  const recordUsage = async (command: ClaudeCommand): Promise<void> => {
    const commandId = getCommandId(command);
    const current = frequencies ?? {};
    const existing = current[commandId];

    const updated: Record<string, CommandFrequency> = {
      ...current,
      [commandId]: {
        commandId,
        count: (existing?.count ?? 0) + 1,
        lastUsed: Date.now(),
      },
    };

    await saveFrequencies(updated);
    await mutate(loadFrequencies(), { optimisticUpdate: () => updated });
  };

  const getFrequentCommands = (commands: ClaudeCommand[]): ClaudeCommand[] => {
    if (!frequencies) return [];

    // Get commands that have been used at least MIN_COUNT_FOR_FREQUENT times
    const frequentIds = Object.values(frequencies)
      .filter((f) => f.count >= MIN_COUNT_FOR_FREQUENT)
      .sort((a, b) => {
        // Sort by count first, then by recency
        if (b.count !== a.count) return b.count - a.count;
        return b.lastUsed - a.lastUsed;
      })
      .slice(0, MAX_FREQUENT_COMMANDS)
      .map((f) => f.commandId);

    // Match commands by their ID
    return commands
      .filter((cmd) => frequentIds.includes(getCommandId(cmd)))
      .sort((a, b) => {
        const aIdx = frequentIds.indexOf(getCommandId(a));
        const bIdx = frequentIds.indexOf(getCommandId(b));
        return aIdx - bIdx;
      });
  };

  const isFrequent = (command: ClaudeCommand): boolean => {
    if (!frequencies) return false;
    const freq = frequencies[getCommandId(command)];
    return freq ? freq.count >= MIN_COUNT_FOR_FREQUENT : false;
  };

  return {
    recordUsage,
    getFrequentCommands,
    isFrequent,
    isLoading,
  };
}
