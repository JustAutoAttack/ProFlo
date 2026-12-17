/** "1.5 KB", "250 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** "1 image", "3 images". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** How long ago, in plain words. Both times are seconds since the epoch. */
export function timeAgo(then: number, now: number): string {
  const seconds = Math.max(0, now - then);
  if (seconds < 45) return "just now";
  if (seconds < 3600) {
    return `${plural(Math.max(1, Math.floor(seconds / 60)), "minute")} ago`;
  }
  if (seconds < 86400) {
    return `${plural(Math.floor(seconds / 3600), "hour")} ago`;
  }
  if (seconds < 86400 * 30) {
    return `${plural(Math.floor(seconds / 86400), "day")} ago`;
  }
  return new Date(then * 1000).toLocaleDateString();
}
