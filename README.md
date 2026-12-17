# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)

## Steps to releases

1. Update versions `package.json` `Cargo.toml` `tauri.conf.json`

2. Update package lock and build new binaries (to catch build issues)

```bash
npm i
npm run build:release
```

3. Update git tag and push to version branch

```bash
git tag v<your version>
git push origin v<your version>
```

4. On GitHub: Repo > Actions

5. Wait for new release to build

### For initial install

1. Download your OS's supported binary

2. Run installer

### For updating

1. Run the app

2. Confirm update
