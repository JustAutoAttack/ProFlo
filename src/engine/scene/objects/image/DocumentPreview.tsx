import { useEffect, useState } from "react";
import type { ImageAsset } from "@/domain/canvas/space";
import {
  DOCUMENT_COLORS,
  parseDocumentStyle,
} from "@/domain/content/documents";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { readDocument } from "@/ipc/assets";

/** Enough to fill the page. */
const SHOWN_CHARS = 4000;
const cache = new Map<string, Promise<string>>();

/** The address changes when a live file does, so it is the key. */
function textOf(asset: ImageAsset) {
  let found = cache.get(asset.url);
  if (!found) {
    found = readDocument(asset.id).then((text) => text.slice(0, SHOWN_CHARS));
    found.catch(() => cache.delete(asset.url));
    cache.set(asset.url, found);
  }
  return found;
}

/** A text file drawn as a page, scaled to whatever box holds it. */
export function DocumentPreview({
  asset,
  fill = false,
  data,
}: {
  asset: ImageAsset;
  /** Fill the box and crop, instead of showing the whole page. */
  fill?: boolean;
  /** The object's saved colors. */
  data?: string | null;
}) {
  const plain = usePlainColorsStore((state) => state.on);
  const style = {
    ...DOCUMENT_COLORS,
    ...(plain ? {} : parseDocumentStyle(data)),
  };
  const [text, setText] = useState("");

  useEffect(() => {
    let cancelled = false;
    textOf(asset)
      .then((value) => !cancelled && setText(value))
      .catch(() => !cancelled && setText("This file cannot be read."));
    return () => {
      cancelled = true;
    };
  }, [asset]);

  return (
    <svg
      viewBox="0 0 850 1100"
      preserveAspectRatio={fill ? "xMidYMin slice" : "xMidYMid meet"}
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <rect
        x="6"
        y="6"
        width="838"
        height="1088"
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth="12"
      />
      <foreignObject x="60" y="60" width="730" height="980">
        <div
          style={{
            height: "100%",
            overflow: "hidden",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            color: style.color,
            fontSize: 24,
            lineHeight: 1.45,
          }}
        >
          {text}
        </div>
      </foreignObject>
    </svg>
  );
}
