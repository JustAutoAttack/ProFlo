import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Only src/ipc may talk to Tauri. */
const TAURI = {
  group: ["@tauri-apps/api", "@tauri-apps/api/*"],
  message: "Only src/ipc may talk to Tauri.",
};

/** Top-level layers, as an alias or a relative path. */
const above = (message, ...names) => ({
  group: names.flatMap((name) => [
    `@/${name}`,
    `@/${name}/**`,
    `**/${name}/**`,
  ]),
  message,
});

/** Folders inside the engine. */
const inside = (message, ...names) => ({
  group: names.flatMap((name) => [
    `@/engine/${name}`,
    `@/engine/${name}/**`,
    `**/${name}/**`,
  ]),
  message,
});

/**
 * ESLint does not merge no-restricted-imports across config blocks (the last matching block
 * wins), so each block lists everything that applies to its files. Every entry is an object.
 */
const restrict = (...patterns) => ["error", { patterns }];

const NO_UP = above(
  "The engine must not import features or the app. Pass them in through slots (see engine/viewport/slots.ts).",
  "features",
  "app",
);

export default defineConfig([
  globalIgnores(["dist", ".change_backup", "src-tauri", "scripts"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Everything except ipc: no Tauri
    files: ["src/**/*.{ts,tsx}"],
    ignores: [".proflo-backup", "src/ipc/**"],
    rules: { "no-restricted-imports": restrict(TAURI) },
  },
  {
    // The engine as a whole: no features, no app
    files: ["src/engine/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": restrict(TAURI, NO_UP) },
  },
  {
    // Engine order, from the bottom: camera and geometry -> scene -> viewport -> canvas.
    // These blocks come after the engine block, so they repeat its rules.
    files: [
      "src/engine/camera/**/*.{ts,tsx}",
      "src/engine/geometry/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": restrict(
        TAURI,
        NO_UP,
        inside(
          "camera and geometry are the bottom of the engine. They must not import scene, viewport or canvas.",
          "scene",
          "viewport",
          "canvas",
        ),
      ),
    },
  },
  {
    files: ["src/engine/scene/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        TAURI,
        NO_UP,
        inside(
          "scene must not import viewport or canvas.",
          "viewport",
          "canvas",
        ),
      ),
    },
  },
  {
    files: ["src/engine/viewport/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        TAURI,
        NO_UP,
        inside("viewport must not import canvas.", "canvas"),
      ),
    },
  },
  {
    // The lower layers must not reach up.
    files: [
      "src/model/**/*.{ts,tsx}",
      "src/stores/**/*.{ts,tsx}",
      "src/lib/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": restrict(
        TAURI,
        above(
          "model, stores and lib must not import engine, features or the app. Move the code down, or let the upper layer subscribe.",
          "features",
          "app",
          "engine",
        ),
      ),
    },
  },
  {
    // ipc may use Tauri, but must not reach up either
    files: ["src/ipc/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        above(
          "ipc must not import engine, features or the app.",
          "features",
          "app",
          "engine",
        ),
      ),
    },
  },
  {
    // features sit below the app: the app composes them, never the other way round
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        TAURI,
        above(
          "features must not import the app. The app composes features, so move the shared code down.",
          "app",
        ),
      ),
    },
  },
  prettier,
]);
