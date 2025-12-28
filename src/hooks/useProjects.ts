import { LocalStorage } from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { useCallback } from "react";
import { randomUUID } from "crypto";
import { basename } from "path";
import type { Project } from "../lib/types";

const STORAGE_KEY = "claude-code:projects";
const SELECTED_KEY = "claude-code:selected-project";

export interface UseProjectsReturn {
  projects: Project[];
  isLoading: boolean;
  selectedProject: Project | undefined;
  addProject: (path: string, name?: string) => Promise<void>;
  removeProject: (id: string) => Promise<void>;
  selectProject: (id: string) => void;
}

export function useProjects(): UseProjectsReturn {
  const [projects, setProjects, isLoading] = useCachedState<Project[]>(
    STORAGE_KEY,
    [],
  );
  const [selectedId, setSelectedId] = useCachedState<string | undefined>(
    SELECTED_KEY,
    undefined,
  );

  const selectedProject =
    projects.find((p) => p.id === selectedId) ?? projects[0];

  const addProject = useCallback(
    async (path: string, name?: string) => {
      // Check for duplicates
      const exists = projects.some((p) => p.path === path);
      if (exists) {
        throw new Error("Project already exists");
      }

      const newProject: Project = {
        id: randomUUID(),
        name: name || basename(path),
        path,
        addedAt: Date.now(),
      };

      const updated = [...projects, newProject];
      setProjects(updated);
      await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

      // Auto-select if first project
      if (projects.length === 0) {
        setSelectedId(newProject.id);
        await LocalStorage.setItem(SELECTED_KEY, newProject.id);
      }
    },
    [projects, setProjects, setSelectedId],
  );

  const removeProject = useCallback(
    async (id: string) => {
      const updated = projects.filter((p) => p.id !== id);
      setProjects(updated);
      await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

      // Update selection if removed project was selected
      if (selectedId === id) {
        const newSelected = updated[0]?.id;
        setSelectedId(newSelected);
        if (newSelected) {
          await LocalStorage.setItem(SELECTED_KEY, newSelected);
        } else {
          await LocalStorage.removeItem(SELECTED_KEY);
        }
      }
    },
    [projects, selectedId, setProjects, setSelectedId],
  );

  const selectProject = useCallback(
    (id: string) => {
      setSelectedId(id);
      LocalStorage.setItem(SELECTED_KEY, id);
    },
    [setSelectedId],
  );

  return {
    projects,
    isLoading,
    selectedProject,
    addProject,
    removeProject,
    selectProject,
  };
}
