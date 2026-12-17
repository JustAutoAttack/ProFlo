import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ChangelogView from "./ChangelogView";
import { useChangelogDialog } from "./changelogStore";

/** The release notes bundled with this build, in a modal. Mounted once in RootLayout. */
export default function ChangelogDialog() {
  const open = useChangelogDialog((state) => state.open);
  const setOpen = useChangelogDialog((state) => state.setOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Changelog</DialogTitle>
          <DialogDescription>
            What changed in each version, newest first.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <ChangelogView />
        </div>
      </DialogContent>
    </Dialog>
  );
}
