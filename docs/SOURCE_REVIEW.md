# Community submission source review

Reviewed on 2026-12-08 for TaskTime 0.7.18, targeting Obsidian 1.13.4 and later.

## Completed fixes

- Renamed local command IDs `open-tasktime` and `open-tasktime-pane` to `open-sidebar` and `open-main-pane`. Obsidian adds the `tasktime:` prefix. Existing custom hotkeys for those two commands must be reassigned; the plugin does not edit the vault’s hotkey configuration.
- Removed planner-leaf detachment from unload, preserving workspace placement across updates.
- Added view-owned cancellation for active timed drags, removing document listeners without saving on disposal. Existing all-day drag, zoom, observer, autocomplete and tooltip cleanup was reviewed.
- Replaced browser confirmation prompts with Obsidian dialogs for task and nested-item deletion. Cancel, Escape and dismissal retain the task. Draft row removal rechecks row identity after confirmation.
- Moved fixed presentation into CSS classes while keeping calculated timeline geometry dynamic. SVG creation uses its owning document, and pointer cancellation no longer depends on a foreign window’s event constructor.
- Replaced imperative settings-tab rendering with named, grouped settings definitions. Search indexing performs no writes or journal lookups. Provider changes still reset projections, conditional rows rebuild, priority tags remain validated, and day-hour changes save together.
- Updated deprecated controls and raised the app floor to 1.13.4 with matching manifest, README and compatibility map.
- Added the official recommended Obsidian ESLint configuration and a zero-warning release gate. It covers all production TypeScript, root manifest, package metadata and license. Generated output, build scripts and mocked tests are excluded from plugin-source linting; tests are separately type-checked and executed.
- Updated build/test tools to patched releases. The lint-only `eslint-plugin-n` matcher is overridden to patched minimatch 11.0.12 or later; lint execution verifies this dependency combination. Removed the redundant `builtin-modules` package in favor of Node’s built-in module list.

## Data, security and lifecycle review

Reviewed task mutation orchestration, note parsing and replacement, provider boundaries, configuration persistence, command routing, dialogs, rendering and interaction cleanup alongside the automated whole-source checks.

Task storage remains Markdown-only. Mutations retain serialization, re-reads, exact-entry checks, destination-first cross-note writes and conditional rollback. Missing notes still require confirmation. Configuration uses an allowlist; transient IDs, caches, drafts and drag state are not saved.

First-party task rendering uses text/DOM APIs rather than HTML injection. No first-party evaluation of downloaded code, telemetry, network requests or Node/Electron imports was found. The audited bundle’s only external import is `obsidian`; its only bundled third-party package input is the daily-notes interface. Existing upstream attribution and the project MIT license remain embedded in the bundle.

The sole local lint suppression documents the live view-adapter closure’s `this` alias; it does not disable an Obsidian or security rule. No source-wide rule suppressions were added.

## Verification

| Check | Result |
| --- | --- |
| Official recommended lint, zero-warning gate | Passed: 0 errors, 0 warnings |
| TypeScript and production bundle | Passed |
| Unit/integration tests | 259 passed in 31 files |
| Real-browser before/after layout comparison | 48 light/dark scenarios, including disclosure and refresh, passed |
| Full npm dependency audit | 0 known vulnerabilities at review time |
| Production bundle imports and dependency notice scope | Passed |
| Release metadata, embedded licenses and checksums | Passed |

New regression coverage includes command routing/ID uniqueness, deletion confirmation cancellation, pane preservation on unload, active drag disposal, settings search definitions, provider changes, priority validation, layout fallback, valid/invalid hour pairs and detached journal rows.

## Remaining external validation

The code and release package are prepared for submission review. These checks do not constitute approval by Obsidian or a full penetration test. A live Obsidian session, testing on the exact minimum version, and mobile-device smoke testing were not performed in this review. Complete the hands-on checks in [Publishing](PUBLISHING.md) before public release, and address any feedback from the directory scanner.

## Review references

- [Obsidian plugin guidelines](https://docs.obsidian.md/plugins/releasing/guidelines)
- [Submission requirements](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins)
- [Developer policies](https://docs.obsidian.md/community-directory/developer-policies)
- [Official ESLint plugin](https://github.com/obsidianmd/eslint-plugin)
- [Obsidian API changelog](https://github.com/obsidianmd/obsidian-api/blob/master/CHANGELOG.md)
