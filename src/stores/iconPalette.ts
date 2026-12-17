import { create } from "zustand";
import { samplePalette, type IconPalette } from "../model/iconAccent";
import appIconUrl from "@/assets/icon.png?url";

type IconPaletteStore = {
  palette: IconPalette | null;
  loaded: boolean;
  /** Reads the app icon and finds its colors. Does nothing after a successful load. */
  load: () => Promise<void>;
};

/** The icon is 512 by 512, and is read at that size. */
const ICON_SIZE = 512;

function readIconPixels(src: string): Promise<Uint8ClampedArray> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = ICON_SIZE;
      canvas.height = ICON_SIZE;

      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!context) {
        reject(new Error("A canvas could not be made"));
        return;
      }

      try {
        context.drawImage(image, 0, 0, ICON_SIZE, ICON_SIZE);

        resolve(context.getImageData(0, 0, ICON_SIZE, ICON_SIZE).data);
      } catch (error) {
        reject(error);
      }
    };

    image.onerror = () => {
      reject(new Error(`The icon could not be loaded: ${src}`));
    };

    image.src = src;
  });
}

export const useIconPaletteStore = create<IconPaletteStore>()((set, get) => ({
  palette: null,
  loaded: false,

  load: async () => {
    if (get().loaded) return;

    try {
      const pixels = await readIconPixels(appIconUrl);

      const palette = samplePalette(pixels, ICON_SIZE);

      set({
        palette,
        loaded: true,
      });
    } catch (error) {
      console.warn("Could not sample the icon", error);
    }
  },
}));
