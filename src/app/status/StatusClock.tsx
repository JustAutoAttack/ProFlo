import { useEffect, useState } from "react";
import { useSettingsStore } from "@/stores/settings/settings";
import { timeOptions } from "./clockFormat";
import { useSystemHour24 } from "./useSystemHour24";

/** The time, at the bottom right of the window. It changes on the minute. */
export default function StatusClock() {
  const [now, setNow] = useState(() => new Date());
  const format = useSettingsStore((state) => state.settings.clockFormat);
  const system = useSystemHour24();

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      const moment = Date.now();
      timer = window.setTimeout(
        () => {
          setNow(new Date());
          schedule();
        },
        60_000 - (moment % 60_000) + 50,
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <time
      dateTime={now.toISOString()}
      title={now.toLocaleDateString([], { dateStyle: "full" })}
    >
      {now.toLocaleTimeString([], timeOptions(format, system))}
    </time>
  );
}
