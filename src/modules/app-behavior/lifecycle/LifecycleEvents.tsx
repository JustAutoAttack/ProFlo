import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  logUiError,
  onTrayCheckUpdates,
  takeTrayNotice,
  takeUncleanExit,
} from "@/ipc/lifecycle";
import { pushEvent } from "@/stores/ui/feed";
import { useUpdateStore } from "@/stores/workspace/updates";
import { copyDiagnostics, showLogs } from "./actions";

/**
 * Forwards interface errors to the log, reports an unclean exit, and shows the first-time
 * tray notice. Renders the unclean-exit dialog when needed.
 */
export default function LifecycleEvents() {
  const [unclean, setUnclean] = useState(false);

  useEffect(() => {
    function onError(event: ErrorEvent) {
      void logUiError(
        `${event.message} at ${event.filename}:${event.lineno}`,
      ).catch(() => undefined);
    }
    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      const text =
        reason instanceof Error
          ? (reason.stack ?? reason.message)
          : String(reason);
      void logUiError(`unhandled rejection: ${text}`).catch(() => undefined);
    }
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    void takeUncleanExit()
      .then((was) => {
        if (was) setUnclean(true);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    function check() {
      void takeTrayNotice()
        .then((show) => {
          if (show) {
            pushEvent(
              "ProFlo is still running in the tray. Use the tray icon's Quit to exit.",
            );
          }
        })
        .catch(console.error);
    }
    function onVisible() {
      if (document.visibilityState === "visible") check();
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, []);

  useEffect(() => {
    const subscription = onTrayCheckUpdates(
      () => void useUpdateStore.getState().check(true),
    );
    return () => {
      void subscription.then((unlisten) => unlisten());
    };
  }, []);

  return (
    <Dialog open={unclean} onOpenChange={setUnclean}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>ProFlo did not close properly last time</DialogTitle>
          <DialogDescription>
            Everything you finished is saved. A log was kept. You can open it or
            copy a summary to share. The summary has no paths, names or library
            content.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void showLogs()}
          >
            Open logs folder
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyDiagnostics()}
          >
            Copy diagnostics
          </Button>
          <Button type="button" onClick={() => setUnclean(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
