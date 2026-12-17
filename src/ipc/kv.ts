import { invoke } from ".";

/** Interface state kept by Rust. Keys start with "ui.". */
export function loadKv(key: string): Promise<string | null> {
  return invoke<string | null>("load_kv", { key });
}

export function saveKv(key: string, value: string): Promise<void> {
  return invoke<void>("save_kv", { key, value });
}
