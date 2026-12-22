import { invoke } from ".";
import type { Applied, Id } from "@/domain/library/library";

/** What an export would hold, read before any file is written. */
export type ExportSummary = {
  items: number;
  images: number;
  /** Items that also live outside the project and come along as copies. */
  outside: number;
};

/** What a project file holds, read before anything is imported. */
export type ProjectPreview = {
  title: string;
  /** Seconds since the Unix epoch. */
  createdAt: number;
  appVersion: string;
  formatVersion: number;
  items: number;
  images: number;
  outside: number;
  bytes: number;
};

export function projectExportSummary(project: Id): Promise<ExportSummary> {
  return invoke<ExportSummary>("project_export_summary", { project });
}

/** Asks where to save, then writes the project. Resolves to the path, or null if cancelled. */
export function exportProject(project: Id): Promise<string | null> {
  return invoke<string | null>("export_project", { project });
}

/** Asks for a project file. Resolves to its path, or null if cancelled. */
export function pickProjectFile(): Promise<string | null> {
  return invoke<string | null>("pick_project_file");
}

/** Checks a project file and says what is in it. Rejects with a message if it cannot be used. */
export function inspectProject(path: string): Promise<ProjectPreview> {
  return invoke<ProjectPreview>("inspect_project", { path });
}

/** Adds the project as a new one. Rejects, changing nothing, if anything is wrong. */
export function importProject(path: string): Promise<Applied> {
  return invoke<Applied>("import_project", { path });
}
