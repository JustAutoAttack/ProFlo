from pathlib import Path

FILES = """
src/engine/viewport/import/useImageImport.ts
src/engine/viewport/hooks/useViewportSelection.ts
src/engine/viewport/hooks/useViewportKeys.ts
src/engine/viewport/pointer/onPointerMove.ts
src/engine/viewport/Viewport.tsx
src/engine/canvas/Canvas.tsx
src/engine/scene/computeScene.ts
src/engine/scene/objects/image/ImageObject.tsx
src/engine/scene/objects/image/imageVariants.ts
src/stores/canvas/cursor.ts
src/stores/canvas/selection.ts
src/modules/editing/selection/actionHelpers.ts
src/modules/workspaces/panels/panelActions.tsx
src/app/AppShell.tsx
src/app/GlobalOverlays.tsx
""".split()

root = Path.cwd()
parts, missing = [], []
for name in FILES:
    path = root / name
    if path.is_file():
        parts.append(f"===== {name} =====\n{path.read_text(encoding='utf-8')}\n")
    else:
        missing.append(name)

if missing:
    parts.append("===== MISSING =====\n" + "\n".join(missing) + "\n")

(root / "bundle.txt").write_text("\n".join(parts), encoding="utf-8")
print(f"bundle.txt: {len(FILES) - len(missing)} files, {len(missing)} missing")
