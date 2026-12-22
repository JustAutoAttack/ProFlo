import { useMemo } from "react";
import { useLibraryStore } from "@/stores/library/library";
import { summarizeProjects } from "./dashboardStats";

/** The library's projects with their counts, recomputed only when the library or sizes change. */
export function useProjectSummaries(sizes: Record<string, number>) {
  const library = useLibraryStore((state) => state.library);
  return useMemo(() => summarizeProjects(library, sizes), [library, sizes]);
}
