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
  let variants = ready.get(asset.id);
  if (!variants && asset.width <= SMALLEST) {
    variants = [{ url: asset.url, width: asset.width }];
    ready.set(asset.id, variants);
  }
  return variants;
}

async function generate(asset: ImageAsset): Promise<ImageVariant[]> {
  const made: ImageVariant[] = [];
  for (const width of SIZES.filter((size) => size < asset.width)) {
    made.push({ url: await imageVariant(asset.id, width), width });
  }
  return [...made, { url: asset.url, width: asset.width }];
}

function pump() {
  while (active < MAX_ACTIVE && queue.length > 0) {
    const asset = queue.pop()!; // newest request first: that is what is on screen now
    queued.delete(asset.id);
    if ((wanted.get(asset.id) ?? 0) === 0 || ready.has(asset.id)) {
      total--;
      report();
      continue;
    }
    active++;
    running.add(asset.id);
    generate(asset)
      .then((variants) => {
        ready.set(asset.id, variants);
      })
      .catch((error) => {
        console.warn(`Could not make copies of ${asset.name}`, error);
        ready.set(asset.id, [{ url: asset.url, width: asset.width }]);
      })
      .finally(() => {
        active--;
        running.delete(asset.id);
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
  asset: ImageAsset,
): ImageVariant[] | undefined {
  const variants = useSyncExternalStore(subscribe, () => snapshot(asset));

  useEffect(() => {
    wanted.set(asset.id, (wanted.get(asset.id) ?? 0) + 1);
    if (
      !ready.has(asset.id) &&
      !queued.has(asset.id) &&
      !running.has(asset.id) &&
      asset.width > SMALLEST
    ) {
      queued.add(asset.id);
      queue.push(asset);
      total++;
      report();
      pump();
    }
    return () => {
      wanted.set(asset.id, (wanted.get(asset.id) ?? 1) - 1);
    };
  }, [asset]);

  return variants;
}

/** Forgets the previews of images that were deleted. */
function forgetImages(ids: string[]) {
  for (const id of ids) ready.delete(id);
}

// The asset store drops deleted images; their previews go with them.
useAssetStore.subscribe((state, previous) => {
  const gone = Object.keys(previous.assets).filter(
    (id) => !(id in state.assets),
  );
  if (gone.length > 0) forgetImages(gone);
});
