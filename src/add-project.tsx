import {
  Form,
  ActionPanel,
  Action,
  Icon,
  showToast,
  Toast,
  popToRoot,
} from "@raycast/api";
import { useState } from "react";
import { useProjects } from "./hooks/useProjects";

export default function AddProjectCommand() {
  const { addProject } = useProjects();
  const [name, setName] = useState("");

  async function handleSubmit(values: { projectPath: string[] }) {
    const path = values.projectPath[0];
    if (!path) {
      await showToast({
        style: Toast.Style.Failure,
        title: "No directory selected",
        message: "Please select a project directory",
      });
      return;
    }

    try {
      await addProject(path, name || undefined);
      await showToast({
        style: Toast.Style.Success,
        title: "Project added",
        message: `Added ${name || path}`,
      });
      await popToRoot();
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
      <Form.Description
        title="Note"
        text="Claude commands will be scanned from {project}/.claude/commands/ and ~/.claude/commands/"
      />
    </Form>
  );
}
