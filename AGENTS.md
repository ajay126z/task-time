# TaskTime development

TaskTime plans tasks and events in Obsidian across Day, Week and optional Cycle. Schema 9 stores settings. Markdown holds scheduled activities, all-day tasks, optional Weekly Tasks and repeat rules.

## Branch workflow

- Use `dev` for all development, including features, fixes, tests, documentation and release preparation. Check the current branch before editing or committing.
- Reserve `main` for stable releases. Merge `dev` into `main` only when preparing a release, after validation passes. Create release tags from `main`.
- After a release, switch back to `dev` before starting the next update.

## Build and validation

- Minimum supported Obsidian is 1.13.4. Settings must use searchable definitions; persist through the plugin configuration allowlist.
- Run `npm run lint` with zero warnings, `npm run build` (TypeScript including tests, then production esbuild) and `npm test -- --cache=false` before delivery.
- Never hand-edit generated `main.js`. Keep it in sync with source.
- After every TaskTime code or stylesheet update, once the build and validation pass, copy only `manifest.json`, `main.js` and `styles.css` to `/Users/ajayz/Documents/TaskTime Test Vault/.obsidian/plugins/tasktime/`. Verify each copy byte-for-byte against the repository. Preserve `data.json`, notes and all other vault files. Report any sync failure.
- Keep versions consistent in `package.json`, `package-lock.json`, `manifest.json`, and `versions.json`.
- Install packages contain `tasktime/main.js`, `tasktime/manifest.json`, `tasktime/styles.css`, `tasktime/LICENSE` and `tasktime/THIRD_PARTY_LICENSES.md`.

## Data invariants

- Daily Notes and optional Weekly Notes store entries. The selected repeat rules note holds templates, series links, generated and skipped dates, and pending copies. Saved copies are independent Markdown entries.
- Pass only `configuration()` output to `saveData`. Never put entries, entry IDs, snapshots, caches, drafts or zoom in `data.json`. Timer recordings use local storage or, with sync enabled, `ActivityTimer.json` in the plugin directory.
- Before retiring legacy data, write a non-overwriting Markdown recovery archive. Failure stops migration before replacing `data.json`. Leave historical backups alone.
- `note.ts` owns time-range grammar and heading boundaries. `note-store.ts` reads timed entries under the schedule heading and top-level untimed checkboxes throughout the Daily Note, retaining exact parent and indented child content. Preserve frontmatter, fences, and unrelated prose.
- Entry IDs are memory-only, tied to the exact read. `locateEntry` tolerates unrelated edits but rejects changed or ambiguous entries. Never guess identity.
- `application/task-service.ts` serializes reads and mutations; `main.ts` exposes the public task-operation facade. Re-read both notes and use `vault.process` with exact-text guards. For cross-note moves, verify the destination before removing the source. Roll back only if the source is confirmed intact and the destination still matches the write. Preserve uncertain copies for review.
- Timer saves require a successful schedule refresh. Check automatic stops against the next booking again in the guarded mutation, including requests from synced devices.
- Confirm creation of missing notes for additions and moves. Use only the selected provider. Journals may prompt for a template or path after confirmation. Background reads never create notes.
- Treat Tasks metadata as text. The Daily Note sets the calendar day; do not rewrite embedded due dates or invoke recurrence/completion automation.
- Validate timed writes in integer minutes from midnight, at least 10 minutes long and ending by midnight. The reader also accepts shorter ranges. Reject scheduling conflicts, including hidden entries and repeat previews. Preserve existing overlaps.
- Categories use a root tag and one to five levels (default two). Preserve deeper paths and roll up minutes to the nearest visible ancestor when the limit drops. Preview path changes before rewriting TaskTime entries and repeat templates. Preserve unrelated text.

## CSS compatibility

- Avoid `:has()` in stylesheets. Set explicit classes in the renderer and update them when UI state changes.
- Avoid browser features that Obsidian CSS lint flags as unexpected or partially supported. Use supported alternatives such as `gap: 0 6px` for horizontal grid spacing. Check stylesheet changes for compatibility warnings before release.

## UI invariants

- Day offers Clock (`circle`, also the fallback for old horizontal settings), Vertical and Blocks. Week offers Vertical, Horizontal, Blocks and Tasks list. Optional Minimal Blocks works in Day and Week. Cycle offers Calendar and Grid.
- Respect the configured week start. Day and Week time-grid moves stay in the source week. Cycle dates and list headings let daily entries move across weeks without changing their time. Dialogs accept any valid destination date.
- `ui/view.ts` owns selection, scroll and live zoom. Save Day and Week zoom in vault-local storage with separate mobile and desktop keys. Defer rendering while dragging.
- `captureSpan` is a preview, never a task. Clear when the task dialog closes or dates change; retain while a failed save leaves the dialog open.
- `zoom.ts` clamps 0.5–4 and owns stable-root pinch/modified-wheel/pan handling. Second touch cancels single-pointer edits; all coordinate transforms use the same zoom scale.
- Horizontal week dragging uses `TimelineOptions.dayDrag`. Keep document handlers across preview reparenting; restore preview DOM before async saves. Resize stays on the source day. Preserve cancellation and outside-drop behavior.
- `domain/hours.ts` controls shading and clipping in Day and Week calendars. Keep zoom and Clock ring bounds aligned. Use transient boundary blockers for pointer edits. Never serialize blockers or change hidden tasks. Dialogs can schedule outside visible hours.
- When enabled, priorities use standalone configured tags and Tasks priority emojis.

## Modules and documentation

- `src/main.ts`: lifecycle, configuration persistence, workspace routing and public task-operation facade.
- `src/application/` owns commands, task caches, guarded edits, repeat copies and recovery, schedule undo, category updates and timer sync.
- `src/core/`: shared types and the persisted configuration allowlist.
- `src/domain/`: pure scheduling, date/week, priority and display-hour logic.
- `src/notes/`: Markdown grammar, nested items, daily/weekly entry parsing and edit helpers.
- `src/integrations/`: Daily/Periodic Notes and Journals file lookup/creation.
- `src/ui/`: planner, settings, dialogs and reusable task components.
- `src/ui/planner/`: toolbar, task lists, calendar bindings and pane resizing through narrow live adapters to view-owned state.
- `src/ui/calendar/`: calendar rendering, fitting, zoom and pointer gestures.
- `tests/`: all tests; `tests/support/` contains shared host stubs. Do not put tests in `src/`.
- `docs/ARCHITECTURE.md` and `docs/DESIGN.md` cover module boundaries, data flow and UX decisions. Update them when responsibilities or user behavior change.
- If a change alters a flow shown in a diagram, update the diagram in the same commit.

## Nested Markdown items

- `children.ts` parses indented checkboxes, bullet and numbered items into transient projections. Fenced examples are skipped; line offsets are never persisted separately.
- `children-view.ts` renders child items under task rows and inside vertical blocks. Child input/pointer events must not open the parent editor or initiate dragging.
- Child completion goes through the same guarded note mutation as parent edits, changing only the checkbox character. Never independently serialize or normalize child lists. Parent/child completion stays independent.
- Group Week lists by displayed date. Desktop defaults to seven days and mobile to three. Respect short pages and Workweek. Route edits and links using the group date.
- Vertical blocks keep their time-derived size; long child lists scroll. Touch pan targets the nested list while pinch still zooms the calendar.

## All-day tasks and weekly panes

- `getPlan` returns timed entries and `getAllDay` returns untimed checkboxes. Both include eligible repeat previews. Keep all-day flags and zero time fields out of Markdown.
- `moveAllDay` uses the guarded note transaction for untimed moves and timed conversion. Same-note conversion from outside the configured heading must remove the source and append under that heading so the resulting timed task remains visible.
- `all-day-drag.ts` binds transient pointer sources/targets with a WeakMap. Validate the live destination again in the mutation. Reject invalid/occupied drops; cancel on Escape, blur, pointer cancellation, or view disposal. Preserve mouse, pen, and touch support.
- Respect Day and Week all-day visibility. Schedule buttons provide an alternative to dragging. Child checklists move with their parent.
- Day and Week stacked panels keep separate ratios in the view. Desktop side widths and Cycle split ratios use local storage. Keep panes independently scrollable. The standalone Week list has no divider.

- Timed calendar move gestures use `timedAllDayHover` to target all-day sections. Never convert during edge resizing. Recheck the release point, clear highlighting on cancellation, and restore preview DOM before async saves. `moveTimedToAllDay` uses the guarded transaction; remove only the parent time range, preserving child content and tags.

## Task interaction UX

- Toolbar Add opens an all-day draft. Free-time selections open Quick Add when category rules are enabled and available, otherwise the timed editor. Only regular Blocks supports Paint. Clear selection on dialog close.
- Task menus use the task’s actual date and existing guarded mutations. Opening a Daily Note never creates one.
- Checklist progress and display-only priority labels are derived projections; preserve original tags in Markdown.

- Calendar task panes start hidden; a toolbar toggle reveals the resizable list, with separate persisted showDayTasks/showWeekTasks configuration. The explicit weekly list layout remains available.

- All-day section collapse is view-local per date. Collapsed headers remain registered drop targets; never persist task or date metadata for this UI state.

- All-day time targets provide transient slot previews from their resolved drop destination; clear them when changing targets, rejecting a slot, canceling, or releasing. Render with the calendar’s zoom scale and never intercept pointers.
- Clock has an optional collapsible horizontal timeline. Both render the same date and share capture/zoom state.

- Calendar month is a Cycle period. Align dates to `weekStartsOn` with empty cells outside the month. Batch reads must never create notes.

- Cycle date drops use `moveTaskToDate`. Explicit All-day targets convert timed entries. Retain creation confirmation and overlap checks.
- `hideCycleWeekNumbers` hides week labels. `showCycleWeekNumbers` selects calendar numbering (week 1 contains January 4) instead of period-relative numbering. Clip week selections to the period.

- Cycle Tasks shows the selected day or week. `continuousCycleAgenda` defaults off. When enabled, follow agenda scrolling without rebuilding the calendar.
- Day Vertical Now overrides cached scroll. Clock ticks and hour labels are configurable independently of the calendar grid.

- Read legacy Month preferences only for migration. The old Month command opens Calendar month in Cycle.

## Weekly Note planning

- Weekly tasks are opt-in, scoped to `weeklyTaskHeading` and use Periodic Notes/Calendar or the selected weekly Journals journal. Provider period boundaries must match TaskTime; never fall back to another provider.
- notes/weekly-store.ts reads scoped entries; integrations/weekly-notes.ts resolves provider files; weekly: endpoints and caches are transient. Reuse guarded note transactions for both directions. Weekly transfers stay in the Weekly Note’s week, except that dropping a weekly entry on a Cycle date can move it to any displayed date as an all-day task. Daily-to-weekly moves remove the time and preserve tags, dates and children.
- Keep the collapsible weekly shelf independent of daily task-pane visibility. Dated weekly tasks do not auto-schedule. Missing weekly notes require confirmation; reads never create them.

- Weekly shelf Add task uses ActivityModal in weekly mode and the guarded weekly endpoint. Wiki links resolve relative to the weekly source. Daily list group targets preserve time; explicit All-day sections convert. Keep list grips independent of the weekly integration switch.
- Vertical cards support dragging from the title, time and unused space. Keep checklist scrolling separate. List grips appear on hover or focus and stay visible on touch. Cancel edge scrolling when dragging ends.

- Weekly task editing/deletion use the guarded weekly endpoint and preserve nested content on edits. Row activation must not intercept links, checklist controls, or grips.
- note-link-suggest.ts provides dialog-local wiki-link completion. Keep text outside the active link unchanged, display paths for disambiguation, update the draft after insertion, and dispose listeners/popups on close.

- The parent task dialog edits nested Markdown inline for daily and weekly tasks. Pass an optional nested draft to guarded mutations: undefined preserves exact raw children; empty removes them. Normalize edited lines inside the parent, keep deeper indentation, and never save draft contents to JSON.

- NestedEditor edits a transient row model in the parent dialog. Reordering moves subtrees and attached continuation content; reject drops into the source subtree, clean up pointer listeners on cancel/disposal, and keep keyboard move/indent controls. Preserve unrepresentable prose/fences rather than dropping them.

- `showDayTimeline` and `enableWeekHorizontal` default to true. Disabled Week Horizontal falls back to Vertical.
- Nested-row actions reveal on hover/focus without changing drag geometry; retain touch/narrow-screen access. task-tooltip supplies styled Clock/timeline hover descriptions and cleans up on drag, blur, scroll, Escape, and element removal.

- Week Horizontal shares one scrollable grid and axis. Use the gutter from `fit.ts` (228 px, 144 px compact, 88 px with All-day hidden) for zoom and hit testing. Preserve resize and cross-day move bounds.
- Wikilink completion uses a basename only if unique across all Markdown files, otherwise a vault path. Clock ring controls share persisted ringHours with Settings. Past timed styling is display-only.

- fit.ts defines width-based minute scale and adaptive tick spacing. Week horizontal and day timelines must share the same fitted scale for drawing, dragging, selection and zoom. Resize re-renders after a meaningful dimension change and defers during gestures.
- Enter in a nested text row splits at the caret into a same-type sibling after its subtree, preserves nesting, and focuses the new row. Respect autocomplete consumption, IME composition, and modifier shortcuts.

- Timeline grid divisions follow `gridInterval` (10/15/30/60 minutes, default 30) independently of zoom and labels. Keep minor, half-hour and hour borders distinct in both themes.

- Grid visibility is configuration-only: separate clamped 0–100 light/dark values, default 34/40. Theme CSS selects the appropriate variable automatically; 0 hides grid borders. Interval changes must reach Day timeline and both Week orientations without changing snap rules or Clock ticks.

- Cropped vertical calendars fit minutes to the available body height before rendering task geometry; use that scale for Now and pointer edits. Establish split-pane sizes before drawing, and redraw on divider release/keyboard resize.
- Checklist disclosure uses transient view-owned date/entry keys; never persist it. Disclosure events stay out of task click/drag handlers, and nested checkbox mutations remain unchanged.

- Day timeline fitting observes the actual timeline viewport, not only the outer leaf. Disconnect its observer before rebuilding/closing; defer updates while gestures are active. Keep fitted drawing and pointer scales identical.

- Horizontal calendars floor their effective zoom at the pane-fitting scale; use horizontalZoom for both drawing and scroll anchoring. Reserve Week scrollbar space before measuring its time axis.

- fittedVerticalScale floors calendar height at its viewport for both full-day and cropped hours. Retain normal full-day density above that floor, and use the effective scale for vertical zoom anchoring and task geometry.

- Layout commands reuse a sidebar planner or open one on the right. Today, Previous and Next prefer the active planner. Only the explicit main-pane command opens a main tab. Keep availability checks free of navigation and honor disabled layouts.

- TaskTime is the visible product name. Preserve the `tasktime` plugin/package ID, the community-ready command IDs (`open-sidebar`, `open-main-pane`) and existing view IDs, CSS hooks, settings schema, default `TaskTime` note heading and legacy recovery filenames/content as the standalone plugin identity.

- The build embeds LICENSE and THIRD_PARTY_LICENSES.md in main.js. Keep notices for retained adapted code and bundled dependencies; audit esbuild metafile inputs before adding or removing dependency notices. Do not attribute removed features as included.

- `prioritiesEnabled` defaults to false, including for saved settings without that field. Hide the dialog selector and priority presentation when disabled; retain configured mappings and preserve every existing tag in note edits. Use domain/priority.ts for interpretation and effective display mappings.
