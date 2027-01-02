# Contributing to TaskTime

## 1. Set up (once)

You need Git, Obsidian 1.13.4+ and Node.js 22.13+ (22.x), 24.x or 26+.

```sh
git clone https://github.com/ajay126z/task-time.git
cd task-time
git switch dev
npm ci
```

If you have never committed on this computer, set your Git name and email:

```sh
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

Use a separate test vault, not your real notes.

## Branches

| Branch | Use it for |
| --- | --- |
| `dev` | All work: features, fixes, tests, docs and release preparation |
| `main` | Stable releases only. Release tags are created here. |

If you work from a fork, open your pull request against `dev`, not `main`.

## 2. Change code

```sh
git switch dev
git pull
npm run dev        # rebuilds main.js on each change; Ctrl+C to stop
```

- Edit files in `src/` (and `styles.css` for styling). Never edit `main.js` by hand.
- To try a change, copy the plugin into your test vault, then disable and enable TaskTime:

```sh
VAULT="$HOME/Documents/TaskTime Test Vault"
mkdir -p "$VAULT/.obsidian/plugins/tasktime"
cp main.js manifest.json styles.css "$VAULT/.obsidian/plugins/tasktime/"
```

- Settings go in `data.json`. Tasks stay in Markdown notes.
- Before development, read [AGENTS.md](../AGENTS.md) and the relevant sections of [Architecture](ARCHITECTURE.md), [Design](DESIGN.md) and the [User Guide](USER_GUIDE.md).

## 3. Test

Add or update tests in `tests/`. While working, run one file:

```sh
npm test -- tests/modal.test.ts
```

### Run all tests before you commit

```sh
npm run lint                  # must have zero warnings
npm test -- --cache=false     # all unit tests
npm run build                 # type check and production build
```

Stop the development watcher before validation. Run `npm run build` last. It replaces the development `main.js` with the production one.

After validation, copy the three production files to your test vault again and verify each copy. Preserve settings and notes.

### Desktop UI tests (macOS only)

Run these for UI changes and before every release. The Journals plugin must be installed in your test vault.

```sh
npm run build
node tests/desktop/run.mjs "$HOME/Documents/TaskTime Test Vault/.obsidian/plugins/journals"
```

See [UI_TESTING.md](UI_TESTING.md) for results and failures. Check mobile changes by hand on a phone.

## 4. Commit

```sh
git status                    # check what changed
git add src tests styles.css main.js
git commit -m "Fix overlap check when moving a task"
git push
```

Add any other files you changed, such as docs. Don't commit logs or test vault files.

## 5. Release

Replace `X.Y.Z` with the new version number. Set it once and keep the same terminal open, as the commands below reuse it.

```sh
VERSION=X.Y.Z
```

**a. Prepare on `dev`**

```sh
npm version "$VERSION" --no-git-tag-version   # updates package.json and package-lock.json
```

Then:

1. Set `"version"` in `manifest.json` to the new version.
2. Add a line to `versions.json`: `"X.Y.Z": "<minAppVersion>"`. Copy `minAppVersion` from `manifest.json`. This records the oldest Obsidian version that can run this release.
3. Update the README, user guide and publishing instructions. Write `docs/releases/X.Y.Z.md`.

```sh
npm run release               # checks everything and stages files in dist/
git add package.json package-lock.json manifest.json versions.json main.js styles.css README.md docs
git commit -m "Release $VERSION"
git push
```

**b. Merge into `main`**

```sh
git switch main
git pull
git merge --ff-only dev
npm ci
npm run release               # validate again after the merge
git status                    # should show no changed files
```

If the branches have diverged, reconcile them on `dev` and repeat validation before updating `main`.

Before tagging, run the desktop UI tests and install the files from `dist/X.Y.Z/` in a clean vault.

**c. Tag and publish**

```sh
git tag "$VERSION"            # no "v" prefix
git push --atomic origin main "refs/tags/$VERSION"
```

The tag starts the GitHub release workflow. Check that it passes in the **Actions** tab and that the release has `main.js`, `manifest.json` and `styles.css`.

Compare the three downloaded assets with the local SHA-256 checksums and verify their GitHub attestations. Return to `dev` with `git switch dev`.

### If the release workflow fails

| Failed step | Fix |
| --- | --- |
| Check tag and release notes | The tag must match the version in `manifest.json`, and `docs/releases/<version>.md` must exist |
| Lint, test, and build | Run `npm run release` locally to see the error |
| Verify the build matches | The committed `main.js`, `manifest.json` or `styles.css` differs from a fresh build |

For a temporary GitHub problem, rerun the workflow from the **Actions** tab. If files need changing, release a new version. Never move or replace a published tag.

For packaging and community submission, see [PUBLISHING.md](PUBLISHING.md).
