import { useState } from "react";
import { Button } from "@/components/ui/button";
import { enterNewProject } from "@/modules/workspaces";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";

/** Asks for a name, creates the project, and opens it. Shown while the store says it is naming. */
export function NewProjectDialog() {
  const naming = useDashboardStore((state) => state.naming);
  const [name, setName] = useState("");

  if (!naming) return null;

  function cancel() {
    setName("");
    useDashboardStore.getState().stopNaming();
  }

  async function create() {
    const title = name.trim();
    if (!title) return;
    const id = await useLibraryStore.getState().createProject(title);
    setName("");
    useDashboardStore.getState().stopNaming();
    if (id !== null) enterNewProject(id);
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        className="bg-card flex w-80 flex-col gap-3 rounded-lg border p-4 shadow-lg"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            cancel();
          }
        }}
      >
        <h2 className="text-sm font-medium">New project</h2>
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Project name"
          aria-label="Project name"
          className="bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={cancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!name.trim()}>
            Create and open
          </Button>
        </div>
      </form>
    </div>
  );
}
