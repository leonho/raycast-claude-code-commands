import {
  List,
  ActionPanel,
  Action,
  Icon,
  Color,
  getPreferenceValues,
  showToast,
  Toast,
  Clipboard,
  confirmAlert,
  Alert,
  Form,
  useNavigation,
} from "@raycast/api";
// Form and useNavigation used in AddProjectInline
import { useState } from "react";
import { useProjects } from "./hooks/useProjects";
import { useCommands } from "./hooks/useCommands";
import { useCommandFrequency } from "./hooks/useCommandFrequency";
import { runInTerminal, buildClaudeCommand } from "./lib/terminal";
import type { Preferences, ClaudeCommand, Project } from "./lib/types";

export default function RunClaudeCommand() {
  const preferences = getPreferenceValues<Preferences>();
  const {
    projects,
    isLoading: projectsLoading,
    selectedProject,
    selectProject,
    removeProject,
  } = useProjects();

  const {
    commands,
    globalCommands,
    projectCommands,
    isLoading: commandsLoading,
    revalidate,
  } = useCommands(selectedProject?.path);

  const {
    recordUsage,
    getFrequentCommands,
    isLoading: frequencyLoading,
  } = useCommandFrequency();

  const isLoading = projectsLoading || commandsLoading || frequencyLoading;

  // Search text state for inline argument input
  const [searchText, setSearchText] = useState("");

  // Parse search text: "commandName extra args" or just search query
  const parsedSearch = parseSearchText(searchText, commands);

  async function handleRunCommand(command: ClaudeCommand, args?: string) {
    if (!selectedProject) {
      await showToast({
        style: Toast.Style.Failure,
        title: "No project selected",
        message: "Please add a project first",
      });
      return;
    }

    try {
      await runInTerminal(
        selectedProject.path,
        command.name,
        preferences.terminalApp,
        args,
      );
      // Record command usage for frequency tracking
      await recordUsage(command);
      await showToast({
        style: Toast.Style.Success,
        title: "Running command",
        message: `/${command.name}${args ? " " + args : ""} on ${selectedProject.name}`,
      });
      // Clear search after running
      setSearchText("");
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to run command",
        message: String(error),
      });
    }
  }

  async function handleCopyCommand(command: ClaudeCommand) {
    if (!selectedProject) return;

    const fullCommand = buildClaudeCommand(selectedProject.path, command.name);
    await Clipboard.copy(fullCommand);
    await showToast({
      style: Toast.Style.Success,
      title: "Command copied",
    });
  }

  async function handleRemoveProject(project: Project) {
    const confirmed = await confirmAlert({
      title: "Remove Project?",
      message: `"${project.name}" will be removed from your list.`,
      primaryAction: {
        title: "Remove",
        style: Alert.ActionStyle.Destructive,
      },
    });

    if (confirmed) {
      await removeProject(project.id);
      await showToast({
        style: Toast.Style.Success,
        title: "Project removed",
      });
    }
  }

  if (projects.length === 0) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.Folder}
          title="No projects added"
          description="Add a project to get started"
          actions={
            <ActionPanel>
              <Action.Push
                title="Add Project"
                icon={Icon.Plus}
                target={<AddProjectInline />}
              />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  // Handle Tab to autocomplete command name
  function handleAutocomplete(command: ClaudeCommand) {
    setSearchText(`/${command.name} `);
  }

  // Filter commands based on parsed search
  const displayCommands = parsedSearch.selectedCommand
    ? [parsedSearch.selectedCommand]
    : commands;

  const frequentCommands = parsedSearch.selectedCommand
    ? []
    : getFrequentCommands(displayCommands);
  const frequentCommandPaths = new Set(frequentCommands.map((c) => c.path));

  // Exclude frequent commands from regular sections to avoid duplicates
  const displayProjectCommands = displayCommands.filter(
    (c) => c.scope === "project" && !frequentCommandPaths.has(c.path),
  );
  const displayGlobalCommands = displayCommands.filter(
    (c) => c.scope === "global" && !frequentCommandPaths.has(c.path),
  );

  return (
    <List
      isLoading={isLoading}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Search commands or type /command args..."
      searchBarAccessory={
        <ProjectDropdown
          projects={projects}
          selectedProject={selectedProject}
          onSelectProject={selectProject}
          onRemoveProject={handleRemoveProject}
        />
      }
      filtering={!parsedSearch.selectedCommand}
    >
      {commands.length === 0 ? (
        <List.EmptyView
          icon={Icon.Document}
          title="No commands found"
          description={`No .md files in ~/.claude/commands/ or ${selectedProject?.path}/.claude/commands/`}
        />
      ) : (
        <>
          {frequentCommands.length > 0 && (
            <List.Section
              title="Frequently Used"
              subtitle={`${frequentCommands.length} commands`}
            >
              {frequentCommands.map((cmd) => (
                <CommandListItem
                  key={`frequent-${cmd.path}`}
                  command={cmd}
                  args={
                    parsedSearch.selectedCommand?.name === cmd.name
                      ? parsedSearch.args
                      : undefined
                  }
                  onRun={handleRunCommand}
                  onCopy={handleCopyCommand}
                  onRefresh={revalidate}
                  onAutocomplete={handleAutocomplete}
                  isFrequent
                />
              ))}
            </List.Section>
          )}

          {displayProjectCommands.length > 0 && (
            <List.Section
              title="Project Commands"
              subtitle={selectedProject?.name}
            >
              {displayProjectCommands.map((cmd) => (
                <CommandListItem
                  key={cmd.path}
                  command={cmd}
                  args={
                    parsedSearch.selectedCommand?.name === cmd.name
                      ? parsedSearch.args
                      : undefined
                  }
                  onRun={handleRunCommand}
                  onCopy={handleCopyCommand}
                  onRefresh={revalidate}
                  onAutocomplete={handleAutocomplete}
                />
              ))}
            </List.Section>
          )}

          {displayGlobalCommands.length > 0 && (
            <List.Section title="Global Commands" subtitle="~/.claude/commands">
              {displayGlobalCommands.map((cmd) => (
                <CommandListItem
                  key={cmd.path}
                  command={cmd}
                  args={
                    parsedSearch.selectedCommand?.name === cmd.name
                      ? parsedSearch.args
                      : undefined
                  }
                  onRun={handleRunCommand}
                  onCopy={handleCopyCommand}
                  onRefresh={revalidate}
                  onAutocomplete={handleAutocomplete}
                />
              ))}
            </List.Section>
          )}
        </>
      )}
    </List>
  );
}

interface CommandListItemProps {
  command: ClaudeCommand;
  args?: string;
  onRun: (command: ClaudeCommand, args?: string) => Promise<void>;
  onCopy: (command: ClaudeCommand) => Promise<void>;
  onRefresh: () => void;
  onAutocomplete: (command: ClaudeCommand) => void;
  isFrequent?: boolean;
}

function CommandListItem({
  command,
  args,
  onRun,
  onCopy,
  onRefresh,
  onAutocomplete,
  isFrequent,
}: CommandListItemProps) {
  const subtitle = args ? `Args: ${args}` : command.description;

  return (
    <List.Item
      title={`/${command.name}`}
      subtitle={subtitle}
      keywords={command.keywords}
      icon={
        isFrequent
          ? { source: Icon.Star, tintColor: Color.Yellow }
          : command.scope === "project"
            ? Icon.Folder
            : Icon.Globe
      }
      accessories={[
        ...(args ? [{ tag: { value: "with args", color: Color.Blue } }] : []),
        {
          icon: command.scope === "project" ? Icon.Folder : Icon.Globe,
          tooltip:
            command.scope === "project" ? "Project command" : "Global command",
        },
      ]}
      actions={
        <ActionPanel>
          <ActionPanel.Section>
            <Action
              title={args ? `Run with "${args}"` : "Run in Terminal"}
              icon={Icon.Terminal}
              onAction={() => onRun(command, args)}
            />
            <Action
              title="Add Arguments (Tab)"
              icon={Icon.Text}
              shortcut={{ modifiers: [], key: "tab" }}
              onAction={() => onAutocomplete(command)}
            />
          </ActionPanel.Section>

          <ActionPanel.Section>
            <Action
              title="Copy Command"
              icon={Icon.Clipboard}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
              onAction={() => onCopy(command)}
            />
            <Action.Open
              title="Open Command File"
              icon={Icon.Document}
              target={command.path}
              shortcut={{ modifiers: ["cmd"], key: "o" }}
            />
          </ActionPanel.Section>

          <ActionPanel.Section>
            <Action
              title="Refresh Commands"
              icon={Icon.ArrowClockwise}
              shortcut={{ modifiers: ["cmd"], key: "r" }}
              onAction={onRefresh}
            />
            <Action.Push
              title="Add Project"
              icon={Icon.Plus}
              shortcut={{ modifiers: ["cmd"], key: "n" }}
              target={<AddProjectInline />}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

interface ProjectDropdownProps {
  projects: Project[];
  selectedProject: Project | undefined;
  onSelectProject: (id: string) => void;
  onRemoveProject: (project: Project) => void;
}

function ProjectDropdown({
  projects,
  selectedProject,
  onSelectProject,
}: ProjectDropdownProps) {
  return (
    <List.Dropdown
      tooltip="Select Project"
      value={selectedProject?.id ?? ""}
      onChange={onSelectProject}
    >
      {projects.map((project) => (
        <List.Dropdown.Item
          key={project.id}
          title={project.name}
          value={project.id}
          icon={Icon.Folder}
        />
      ))}
    </List.Dropdown>
  );
}

function AddProjectInline() {
  const { pop } = useNavigation();
  const { addProject } = useProjects();
  const [name, setName] = useState("");

  async function handleSubmit(values: { projectPath: string[] }) {
    const path = values.projectPath[0];
    if (!path) {
      await showToast({
        style: Toast.Style.Failure,
        title: "No directory selected",
      });
      return;
    }

    try {
      await addProject(path, name || undefined);
      await showToast({
        style: Toast.Style.Success,
        title: "Project added",
      });
      pop();
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to add project",
        message: String(error),
      });
    }
  }

  return (
    <Form
      navigationTitle="Add Project"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Add Project"
            icon={Icon.Plus}
            onSubmit={handleSubmit}
          />
        </ActionPanel>
      }
    >
      <Form.FilePicker
        id="projectPath"
        title="Project Directory"
        allowMultipleSelection={false}
        canChooseDirectories
        canChooseFiles={false}
      />
      <Form.TextField
        id="name"
        title="Display Name"
        placeholder="Optional - will use folder name"
        value={name}
        onChange={setName}
      />
    </Form>
  );
}

/**
 * Parse search text to detect if user typed a command with arguments.
 * Examples:
 *   "/review focus on auth" → { selectedCommand: reviewCmd, args: "focus on auth" }
 *   "review" → { selectedCommand: undefined, args: undefined } (just filtering)
 */
interface ParsedSearch {
  selectedCommand: ClaudeCommand | undefined;
  args: string | undefined;
}

function parseSearchText(
  searchText: string,
  commands: ClaudeCommand[],
): ParsedSearch {
  const trimmed = searchText.trim();

  // Check if starts with /
  if (!trimmed.startsWith("/")) {
    return { selectedCommand: undefined, args: undefined };
  }

  // Remove leading /
  const withoutSlash = trimmed.slice(1);

  // Find the longest matching command name
  let matchedCommand: ClaudeCommand | undefined;
  let matchedLength = 0;

  for (const cmd of commands) {
    if (
      withoutSlash.startsWith(cmd.name) &&
      cmd.name.length > matchedLength &&
      // Ensure it's a complete match (followed by space or end of string)
      (withoutSlash.length === cmd.name.length ||
        withoutSlash[cmd.name.length] === " ")
    ) {
      matchedCommand = cmd;
      matchedLength = cmd.name.length;
    }
  }

  if (!matchedCommand) {
    return { selectedCommand: undefined, args: undefined };
  }

  // Extract args (everything after command name and space)
  const argsStart = matchedLength + 1; // +1 for the space
  const args =
    withoutSlash.length > argsStart ? withoutSlash.slice(argsStart) : undefined;

  return { selectedCommand: matchedCommand, args };
}
