import { useEffect, useSyncExternalStore } from "react";
import { imageVariant } from "@/ipc/assets";
import type { ImageAsset, ImageVariant } from "@/domain/canvas/space";
import { useAssetStore } from "@/stores/library/assets";

// Smaller copies of an image are made by Rust on demand, a few at a time, and kept on disk, so
// they are made once ever. They are served as files, so nothing here holds image data in memory.
// An image nobody is looking at is never opened.

const SIZES = [256, 1024]; // smallest first
const SMALLEST = SIZES[0];

const MAX_ACTIVE = 3;

const ready = new Map<string, ImageVariant[]>();
const wanted = new Map<string, number>();
const queue: ImageAsset[] = [];
const queued = new Set<string>();
const listeners = new Set<() => void>();
let active = 0;
const running = new Set<string>();
let total = 0;
let done = 0;
let progress: { done: number; total: number } | null = null;

function report() {
  if (done >= total) {
    done = 0;
    total = 0;
    progress = null;
  } else {
    progress = { done, total };
  }
  emit();
}

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Small images need no copies: the original is the only variant. */
function snapshot(asset: ImageAsset): ImageVariant[] | undefined {
  let variants = ready.get(asset.url);
  if (!variants && !asset.missing && asset.width <= SMALLEST) {
    variants = [{ url: asset.url, width: asset.width }];
    ready.set(asset.url, variants);
  }
  return variants;
}

async function generate(asset: ImageAsset): Promise<ImageVariant[]> {
  const made: ImageVariant[] = [];
  // The file is gone, so show whatever previews were kept
  if (asset.missing) {
    for (const width of SIZES.filter((size) => size < asset.width)) {
      await imageVariant(asset.id, width).then(
        (url) => made.push({ url, width }),
        () => undefined,
      );
    }
    return made;
  }
  for (const width of SIZES.filter((size) => size < asset.width)) {
    made.push({ url: await imageVariant(asset.id, width), width });
  }
  return [...made, { url: asset.url, width: asset.width }];
}

function pump() {
  while (active < MAX_ACTIVE && queue.length > 0) {
    const asset = queue.pop()!; // newest request first: that is what is on screen now
    queued.delete(asset.url);
    if ((wanted.get(asset.url) ?? 0) === 0 || ready.has(asset.url)) {
      total--;
      report();
      continue;
    }
    active++;
    running.add(asset.url);
    generate(asset)
      .then((variants) => {
        // Nothing to show leaves the placeholder
        if (variants.length > 0) ready.set(asset.url, variants);
      })
      .catch((error) => {
        console.warn(`Could not make copies of ${asset.name}`, error);
        ready.set(asset.url, [{ url: asset.url, width: asset.width }]);
      })
      .finally(() => {
        active--;
        running.delete(asset.url);
        done++;
        report();
        pump();
      });
  }
}

/** How far along the previews being made are, or null when there is nothing to do. */
export function usePreviewProgress() {
  return useSyncExternalStore(subscribe, () => progress);
}

/** Variants of an image, or undefined while they are being made. Asks for them while mounted. */
export function useImageVariants(
  asset: ImageAsset | null,
): ImageVariant[] | undefined {
  const variants = useSyncExternalStore(subscribe, () =>
    asset ? snapshot(asset) : undefined,
  );

  useEffect(() => {
    if (!asset) return;
    wanted.set(asset.url, (wanted.get(asset.url) ?? 0) + 1);
    if (
      !ready.has(asset.url) &&
      !queued.has(asset.url) &&
      !running.has(asset.url) &&
      asset.width > SMALLEST
    ) {
      queued.add(asset.url);
      queue.push(asset);
      total++;
      report();
      pump();
    }
    return () => {
      wanted.set(asset.url, (wanted.get(asset.url) ?? 1) - 1);
    };
  }, [asset]);

  return variants;
}

// The asset store drops deleted images and replaces changed ones; old previews go with them.
useAssetStore.subscribe((state, previous) => {
  for (const [id, asset] of Object.entries(previous.assets)) {
    if (state.assets[id]?.url !== asset.url) ready.delete(asset.url);
  }
});
