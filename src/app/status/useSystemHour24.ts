import { useEffect, useState } from "react";
import { systemHour24 } from "@/ipc/app";

/** The operating system's 24-hour setting, read again whenever the window gets focus. */
export function useSystemHour24(): boolean | null {
  const [value, setValue] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      void systemHour24()
        .then((result) => live && setValue(result))
        .catch(() => live && setValue(null));
    load();
    window.addEventListener("focus", load);
    return () => {
      live = false;
      window.removeEventListener("focus", load);
    };
  }, []);
  return value;
}
