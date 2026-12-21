import WindowSwitcher from "@/features/app-behavior/window/WindowSwitcher";
import StatusClock from "./StatusClock";
import UpdatePill from "./UpdatePill";

export default function StatusBar({ version }: { version: string }) {
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between border-t bg-background px-3 text-[11px] text-primary">
      <div className="flex items-center gap-2">
        <span>Version {version || "…"}</span>
        <UpdatePill />
      </div>

      <div className="flex items-center gap-3">
        <WindowSwitcher />
        <StatusClock />
      </div>
    </footer>
  );
}
