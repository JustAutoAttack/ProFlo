import { LABELS, type Kind } from "./dashboardStats";
import { KindIcon } from "./KindIcon";

/** Icon, count and storage, on a line of its own, for a project card. */
export function ProjectStatLine({
  kind,
  count,
  size,
}: {
  kind: Kind;
  count: number;
  size?: string;
}) {
  return (
    <span
      className="text-muted-foreground grid grid-cols-[0.875rem_2.5rem_1fr] items-center gap-2 text-xs whitespace-nowrap tabular-nums"
      title={LABELS[kind]}
    >
      <KindIcon kind={kind} className="size-3.5" />
      <span>{count}</span>
      <span>{size ?? "—"}</span>
    </span>
  );
}
