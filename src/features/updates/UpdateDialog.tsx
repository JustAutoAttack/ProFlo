import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUpdateStore } from "@/stores/updates";

function percent(downloaded: number, total: number | null): number | null {
  if (!total) return null;
  return Math.min(100, Math.round((downloaded / total) * 100));
}

/** What the person sees when checking for, downloading and installing an update. */
export default function UpdateDialog() {
  const state = useUpdateStore((value) => value);
  const close = () => useUpdateStore.getState().closeDialog();

  let title = "Updates";
  let body: ReactNode = null;
  let actions: ReactNode = null;

  switch (state.status) {
    case "checking":
      title = "Checking for updates";
      body = "Asking for the latest version. Nothing is sent but the request.";
      break;
    case "upToDate":
      title = "ProFlo is up to date";
      body = "You have the newest version.";
      break;
    case "available":
      title = `ProFlo ${state.version} is available`;
      body = (
        <>
          {state.notes && (
            <span className="mb-2 block max-h-40 overflow-y-auto whitespace-pre-wrap">
              {state.notes}
            </span>
          )}
          A backup is saved first. The update downloads only now that you chose
          it, and ProFlo restarts only when you say.
        </>
      );
      actions = (
        <>
          <Button type="button" variant="outline" onClick={close}>
            Later
          </Button>
          <Button
            type="button"
            onClick={() => void useUpdateStore.getState().download()}
          >
            Back up and download
          </Button>
        </>
      );
      break;
    case "backingUp":
      title = "Saving a backup first";
      body = "The download starts when the backup is done.";
      break;
    case "downloading": {
      const done = percent(state.downloaded, state.total);
      title = "Downloading the update";
      body = done === null ? "Downloading…" : `${done}% downloaded.`;
      break;
    }
    case "ready":
      title = "Ready to restart";
      body =
        "The update is downloaded. Everything you finished is saved. Restart when you are ready, or later from Settings > About.";
      actions = (
        <>
          <Button type="button" variant="outline" onClick={close}>
            Later
          </Button>
          <Button
            type="button"
            onClick={() => void useUpdateStore.getState().restart()}
          >
            Restart now
          </Button>
        </>
      );
      break;
    case "error":
      title = "The update did not work";
      body = state.error ?? "Something went wrong.";
      actions = (
        <>
          <Button type="button" variant="outline" onClick={close}>
            Close
          </Button>
          <Button
            type="button"
            onClick={() => void useUpdateStore.getState().check(true)}
          >
            Try again
          </Button>
        </>
      );
      break;
    default:
      break;
  }

  if (actions === null) {
    actions = (
      <Button type="button" variant="outline" onClick={close}>
        Close
      </Button>
    );
  }

  return (
    <Dialog open={state.dialog} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription render={<div />}>{body}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">{actions}</div>
      </DialogContent>
    </Dialog>
  );
}
