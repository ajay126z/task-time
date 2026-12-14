# Publishing TaskTime

## Release identity

- Plugin name: **TaskTime**; plugin ID and installed folder: `tasktime`.
- The release candidate is **0.7.21**. Use the tag `0.7.21` without a `v` prefix.
- Minimum Obsidian version: **1.13.4**. The plugin uses searchable settings definitions and current destructive-button controls. This is the public release supporting the required 1.13 APIs; runtime testing on that exact app version remains outstanding.
- `isDesktopOnly: false`: the production bundle requires only Obsidian; it contains no external Node.js/Electron dependencies. Real-device mobile validation is still required.
- MIT project license in `LICENSE`; retained adapted code and dependency notices in `THIRD_PARTY_LICENSES.md`. Both are embedded in `main.js`, including when the community installer downloads only the three standard files.

## Prepare assets

Run the following commands from the `TaskTime` repository root. The manual-install archive is named `TaskTime-0.7.21.zip`; its top-level folder is `tasktime`, matching the installed plugin ID.

Use Node.js 22.13+ (22.x), 24.x, or 26+:

```sh
npm ci
npm run release
git diff --check
```

`npm run release` runs the official lint rules with zero warnings allowed, runs all tests, builds the plugin, and checks version consistency, embedded licenses, the production bundle, and bundled dependency scope. It stages loose files and SHA-256 checksums in `dist/0.7.21/`. `dist/` is generated and ignored by Git. No command here uploads or publishes anything.

The [release workflow](../.github/workflows/release.yml) builds the tagged source, checks it against the committed bundle, and attests and publishes only `main.js`, `manifest.json`, and `styles.css`. Keep the ZIP, checksums, and standalone notices local. The bundle includes the licenses.

Commit the generated root `main.js` and metadata alongside source changes before tagging. The root manifest, release manifest, package versions, compatibility map, and Git tag must agree. Do not publish `data.json`, vault contents, `node_modules`, test fixtures, or source maps as plugin assets.

## Manual package

After staging, run these commands from the repository root in a shell with `zip`, `unzip` and `shasum`. The archive contains exactly the three plugin assets and two license files.

```sh
(
  set -e
  cd dist/0.7.21
  shasum -a 256 -c SHA256SUMS.txt
  stage=$(mktemp -d)
  mkdir "$stage/tasktime"
  cp main.js manifest.json styles.css LICENSE THIRD_PARTY_LICENSES.md "$stage/tasktime/"
  archive="$PWD/TaskTime-0.7.21.zip"
  (cd "$stage" && zip -X -q "$archive" tasktime/*)
  unzip -t "$archive"
  shasum -a 256 TaskTime-0.7.21.zip > TaskTime-0.7.21.zip.sha256
)
```

## Validation before submission

The local **0.7.21** release passed lint, both TypeScript checks, 329 tests in 32 files, and the production build and license checks. A clean Node 24 install from the lockfile reproduced the staged files byte for byte. Browser simulations covered 14 Clock and 28 timeline gesture scenarios. The [original source review](SOURCE_REVIEW.md) records checks specific to 0.7.18.

The clean install reported a deprecation warning for the development dependency ESLint 9.39.5 and install-script notices for esbuild and fsevents. Review tooling updates separately from the plugin release.

Complete these checks in Obsidian before public release:

- Install the exact release assets in a clean vault; enable, disable, reload, and reopen the planner.
- Exercise Day, Week, and Month in the main pane and sidebar; check the supported minimum app version.
- Test note creation cancellation, cross-note moves, nested content, and concurrent edits with Daily Notes, Periodic Notes, and Journals as applicable.
- Test touch/scroll/pinch and task dialogs on mobile before advertising tested mobile support.
- Address any additional findings from the community directory’s automated review. Local checks do not guarantee directory approval.

## Publish and submit

1. Commit the release notes in `docs/releases/0.7.21.md` with the source and generated files. Run `git tag 0.7.21` and `git push --atomic origin main refs/tags/0.7.21` from the release commit on main.
2. Confirm the workflow succeeded. In an empty directory, run `gh release download 0.7.21 --repo ajay126z/task-time`. Confirm the three files match the local checksums. Run `gh attestation verify main.js --repo ajay126z/task-time` and repeat for the manifest and stylesheet.
3. Sign into the Obsidian Community directory, connect the GitHub account that owns the repository, and submit the plugin through its submission form.
4. Review and resolve scanner feedback. For updates after publication, increment the version and publish a new matching tag/release; do not replace a published release tag.

Once pushed or published, treat release tags and assets as immutable. Make subsequent changes in a new version.

## References

- [Submit your plugin](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)
- [Manifest schema](https://docs.obsidian.md/Reference/Manifest)
- [Submission requirements](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins)
- [Developer policies](https://docs.obsidian.md/community-directory/developer-policies)
- [Official Obsidian ESLint plugin](https://github.com/obsidianmd/eslint-plugin)
