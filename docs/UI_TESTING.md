# Running UI tests

Run all commands from the repository root.

## 1. Quick tests (no Obsidian needed)

These use a stub of the Obsidian API.

```sh
npm ci                              # first time, or after dependencies change
npm test                            # all automated unit tests
npm test -- tests/modal.test.ts     # one file
```

## 2. Desktop tests (real Obsidian, macOS only)

You need:

- Node.js 22.13+ (22.x), 24.x or 26+
- Obsidian installed in `/Applications`
- The Journals plugin installed in a vault you trust

### Example

Your vault is `~/Documents/TaskTime Test Vault`:

```sh
npm ci
npm run build
node tests/desktop/run.mjs "$HOME/Documents/TaskTime Test Vault/.obsidian/plugins/journals"
```

The path must point to the `journals` plugin folder, not the vault root.

### While it runs

- Temporary Obsidian profiles open, for Daily Notes and then Journals. Keep your desktop session available.
- If Obsidian shows a startup prompt, check that it is for the generated `TestVault` before you continue.

### Where results are stored

The runner removes each temporary profile after a successful run.

| Run | Where to look |
| --- | --- |
| Quick tests | Terminal only |
| Desktop tests, passed | Final JSON result in the terminal. The temporary folder is deleted. |
| Desktop tests, failed | `/private/tmp/tasktime-desktop.XXXXXX/` (random ending) is kept |

To keep a copy of the output in Bash or Zsh and preserve the runner’s exit status, use this command.

```sh
set -o pipefail
node tests/desktop/run.mjs "$HOME/Documents/TaskTime Test Vault/.obsidian/plugins/journals" 2>&1 | tee ui-test.log
```

This writes `ui-test.log` in the current folder. Don't commit it.

### If it fails

- Check the last stage reported in the terminal.
- Open `report.json` in the kept temporary folder for the last stage and any recorded error. It may be missing if Obsidian never started the test.

## Before a release

Neither test covers a physical iPhone or Android device. Test mobile changes by hand. For Quick Add, try both the sidebar and main pane. Check the configured initial focus, then type and clear a category query while the keyboard is open. Confirm that the field stays in place and the first match remains visible.

More detail on what is checked: [tests/desktop/README.md](../tests/desktop/README.md)
