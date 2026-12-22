import { useUpdateStore } from "@/stores/workspace/updates";

const VISIBLE_STATUSES = ["available", "backingUp", "downloading", "ready"];

/** Appears next to the version label when an update is available. */
export default function UpdatePill() {
  const status = useUpdateStore((state) => state.status);
  if (!VISIBLE_STATUSES.includes(status)) return null;

  return (
    <button
      type="button"
      data-no-hover
      className="bg-cta text-cta-foreground rounded-full px-2 py-0.5 font-medium"
      onClick={() => useUpdateStore.getState().openDialog()}
    >
      {status === "ready" ? "Restart to update" : "Update available"}
    </button>
  );
}
