# TaskTime development

TaskTime is a minimal weekly planner with timed and all-day tasks for Obsidian. Schema 9 replaces the former Task/Block database and advanced task-management workflows.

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

- Daily Notes and optional Weekly Notes are the only active persistent task stores. `config.ts` allowlists `saveData` fields; never serialize task data, IDs, snapshots, caches, drafts, or zoom.
- Before retiring legacy data, write a non-overwriting Markdown recovery archive. Failure stops migration before replacing `data.json`. Leave historical backups alone.
- `note.ts` owns time-range grammar and heading boundaries. `note-store.ts` reads timed entries under the schedule heading and top-level untimed checkboxes throughout the Daily Note, retaining exact parent and indented child content. Preserve frontmatter, fences, and unrelated prose.
- Entry IDs are memory-only, tied to the exact read. `locateEntry` tolerates unrelated edits but rejects changed or ambiguous entries. Never guess identity.
- `application/task-service.ts` serializes reads and mutations; `main.ts` exposes the public task-operation facade. Re-read both notes and use `vault.process` with exact-text guards. Cross-note moves write destination first, then remove source; failures conditionally roll back without overwriting external edits.
- Missing-note creation requires confirmation for additions and moves. Use the selected provider only; Journals creation permits template/path prompts after confirmation. Background reads never create notes.
- Treat Tasks metadata as text. The Daily Note sets the calendar day; do not rewrite embedded due dates or invoke recurrence/completion automation.
- Times are integer minutes from midnight, minimum 10 minutes, ending by midnight. Added/moved entries cannot overlap. Existing note overlaps remain visible and are never silently removed.
- Each entry is independent: no task/block join, repeat relationships, categories, backlog, logbook, notifications, or separate checklist editing forms.

## UI invariants

- Keep Day Circle with a collapsible horizontal timeline and Vertical; Week vertical/horizontal and tasks-list; Month overview with a continuous monthly agenda. Legacy Day horizontal configuration migrates to Circle.
- Support any selected week and configurable first weekday. Day/Week calendar drag moves stay in that week; Month date drops preserve time across weeks; task popup additions and date edits accept any valid date.
- `view.ts` owns transient selected slots, scroll, and zoom. Task entry uses a dialog; defer rendering while dragging.
- `captureSpan` is a preview, never a task. Clear when the task dialog closes or dates change; retain while a failed save leaves the dialog open.
- `zoom.ts` clamps 0.5–4 and owns stable-root pinch/modified-wheel/pan handling. Second touch cancels single-pointer edits; all coordinate transforms use the same zoom scale.
- Horizontal week dragging uses `TimelineOptions.dayDrag`. Keep document handlers across preview reparenting; restore preview DOM before async saves. Resize stays on the source day. Preserve cancellation and outside-drop behavior.
- `hours.ts` provides display-only grey shading outside configurable start/end hours. Apply it to all five layouts with zoom and half-day clipping. Optional hideOutsideHours crops axes/sectors and uses transient boundary blockers for pointer edits; popup edits remain unrestricted. Never serialize boundary blockers or change hidden tasks.
- Priorities derive from exact configurable tag tokens in note text.

## Modules and documentation

- `src/main.ts`: lifecycle, configuration persistence, workspace routing and public task-operation facade.
- `src/application/`: command registration and the task service owning caches and serialized guarded note mutations.
- `src/core/`: shared types and the persisted configuration allowlist.
- `src/domain/`: pure scheduling, date/week, priority and display-hour logic.
- `src/notes/`: Markdown grammar, nested items, daily/weekly entry parsing and edit helpers.
- `src/integrations/`: Daily/Periodic Notes and Journals file lookup/creation.
- `src/ui/`: planner, settings, dialogs and reusable task components.
- `src/ui/planner/`: toolbar, task lists, calendar bindings and pane resizing through narrow live adapters to view-owned state.
- `src/ui/calendar/`: calendar rendering, fitting, zoom and pointer gestures.
- `tests/`: all tests; `tests/support/` contains shared host stubs. Do not put tests in `src/`.
- `docs/ARCHITECTURE.md` and `docs/DESIGN.md`: module boundaries, data flow and UX decisions. Update these when responsibilities or user behavior change.

## Nested Markdown items

- `children.ts` parses indented checkboxes, bullet and numbered items into transient projections. Fenced examples are skipped; line offsets are never persisted separately.
- `children-view.ts` renders child items under task rows and inside vertical blocks. Child input/pointer events must not open the parent editor or initiate dragging.
- Child completion goes through the same guarded note mutation as parent edits, changing only the checkbox character. Never independently serialize or normalize child lists. Parent/child completion stays independent.
- Week lists group all seven days according to configured week start; route every edit/link using the group's day, not the view's selected date.
- Vertical blocks keep their time-derived size; long child lists scroll. Touch pan targets the nested list while pinch still zooms the calendar.

## All-day tasks and weekly panes

- `getPlan` returns timed entries; `getAllDay` returns untimed checkboxes. Both derive from one in-memory read. All-day uses an internal flag and zero time fields only; no metadata is serialized to the note or JSON.
- `moveAllDay` uses the guarded note transaction for untimed moves and timed conversion. Same-note conversion from outside the configured heading must remove the source and append under that heading so the resulting timed task remains visible.
- `all-day-drag.ts` binds transient pointer sources/targets with a WeakMap. Validate the live destination again in the mutation. Reject invalid/occupied drops; cancel on Escape, blur, pointer cancellation, or view disposal. Preserve mouse, pen, and touch support.
- All-day sections appear in every calendar and weekly task list. Schedule buttons provide an alternative to pointer dragging. Child checklists move with their parent.
- Week calendars share the Day divider logic, with separate view-local ratios and independent pane scrolling. The standalone Week task list has no divider.

- Timed calendar move gestures use `timedAllDayHover` to target all-day sections. Never convert during edge resizing. Recheck the release point, clear highlighting on cancellation, and restore preview DOM before async saves. `moveTimedToAllDay` uses the guarded transaction; remove only the parent time range, preserving child content and tags.

## Task interaction UX

- Toolbar Add task opens the all-day dialog; clicking a calendar slot opens a timed dialog. The modal owns drafts and invokes selection cleanup on every close path.
- Task menus use the task’s actual date and existing guarded mutations. Opening a Daily Note never creates one.
- Checklist progress and display-only priority labels are derived projections; preserve original tags in Markdown.

- Calendar task panes start hidden; a toolbar toggle reveals the resizable list, with separate persisted showDayTasks/showWeekTasks configuration. The explicit weekly list layout remains available.

- All-day section collapse is view-local per date. Collapsed headers remain registered drop targets; never persist task or date metadata for this UI state.

- All-day time targets provide transient slot previews from their resolved drop destination; clear them when changing targets, rejecting a slot, canceling, or releasing. Render with the calendar’s zoom scale and never intercept pointers.
- Circle includes the same horizontal timeline under a view-local collapsible heading. Both render the same date and share capture/zoom state.

- Month uses a six-week grid aligned to weekStartsOn, with clamped month navigation and a resizable continuous agenda of the displayed month. Batch reads refresh once and never create notes. Month previews and completion counts derive from Daily Notes.

- Month drop zones preserve task timing, unlike all-day conversion zones. Use moveTaskToDate and existing guarded note transactions, retaining creation confirmation and overlap checks.
- Week numbering uses the January 4 rule with configured weekStartsOn; Month week links open the exact displayed row.

- Month agenda scrolling updates selection and the date picker without rerendering or losing scroll. Calendar clicks jump to that day. Explicit Month all-day drop zones permit timed conversion across weeks with creation confirmation.
- Day Vertical Now overrides cached scroll; ten-minute clock marks are always visible. Week Show/Hide all-day removes/restores all sections, including the horizontal column; its fixed gutter changes from 228px to 88px for fitting, dragging and zoom.

- continuousMonthAgenda defaults to false in configuration. When disabled, Month renders only the selected day and installs no scroll-follow handler. Switching modes resets the agenda position to the selected date.

## Weekly Note planning

- Weekly tasks are opt-in, scoped to weeklyTaskHeading, and use Periodic Notes or an explicitly selected weekly Journals journal. Provider period boundaries must match TaskTime; never fall back to another provider.
- notes/weekly-store.ts reads scoped entries; integrations/weekly-notes.ts resolves provider files; weekly: endpoints and caches are transient. Reuse guarded note transactions for both directions. Weekly-to-daily moves stay in the selected week; daily-to-weekly moves remove time only, preserving tags, dates and children.
- Keep the collapsible weekly shelf independent of daily task-pane visibility. Dated weekly tasks do not auto-schedule. Missing weekly notes require confirmation; reads never create them.
- showMonthWeeks defaults to true and controls only Month week numbers and links.

- Weekly shelf Add task uses ActivityModal in weekly mode and the guarded weekly endpoint. Wiki links resolve relative to the weekly source. Daily list group targets preserve time; explicit All-day sections convert. Keep list grips independent of the weekly integration switch.
- Nested vertical blocks have a separate move grip that overrides edge resizing. List dragging scrolls overflowing panes at their edges; cancel animation frames with the gesture.

- Weekly task editing/deletion use the guarded weekly endpoint and preserve nested content on edits. Row activation must not intercept links, checklist controls, or grips.
- note-link-suggest.ts provides dialog-local wiki-link completion. Keep text outside the active link unchanged, display paths for disambiguation, update the draft after insertion, and dispose listeners/popups on close.

- The parent task dialog edits nested Markdown inline for daily and weekly tasks. Pass an optional nested draft to guarded mutations: undefined preserves exact raw children; empty removes them. Normalize edited lines inside the parent, keep deeper indentation, and never save draft contents to JSON.

- NestedEditor edits a transient row model in the parent dialog. Reordering moves subtrees and attached continuation content; reject drops into the source subtree, clean up pointer listeners on cancel/disposal, and keep keyboard move/indent controls. Preserve unrepresentable prose/fences rather than dropping them.

- Day layout value circle remains backward-compatible but is labeled Clock in the UI. showDayTimeline and enableWeekHorizontal default true; disabled Week Horizontal falls back to Vertical. Clock ticks use ten-minute increments in 12/24-hour rings.
- Nested-row actions reveal on hover/focus without changing drag geometry; retain touch/narrow-screen access. task-tooltip supplies styled Clock/timeline hover descriptions and cleans up on drag, blur, scroll, Escape, and element removal.

- Week Horizontal uses one scrollable grid and shared axis; fixed day/all-day columns occupy 228px. Subtract that gutter from zoom anchoring and reject hidden drop coordinates. Preserve source resize, cross-day moves and cropped hours.
- Wikilink completion uses a basename only if unique across all Markdown files, otherwise a vault path. Clock ring controls share persisted ringHours with Settings. Past timed styling is display-only.

- fit.ts defines width-based minute scale and adaptive tick spacing. Week horizontal and day timelines must share the same fitted scale for drawing, dragging, selection and zoom. Resize re-renders after a meaningful dimension change and defers during gestures.
- Enter in a nested text row splits at the caret into a same-type sibling after its subtree, preserves nesting, and focuses the new row. Respect autocomplete consumption, IME composition, and modifier shortcuts.

- Timeline grid divisions follow gridInterval (10/15/30/60 minutes, default 10) regardless of zoom/label spacing. Use distinct theme-aware minor, half-hour and hour borders; never use gridline opacity that makes dark-mode lines disappear.

- Grid visibility is configuration-only: separate clamped 0–100 light/dark values, default 34/40. Theme CSS selects the appropriate variable automatically; 0 hides grid borders. Interval changes must reach Day timeline and both Week orientations without changing snap rules or Clock ticks.

- Cropped vertical calendars fit minutes to the available body height before rendering task geometry; use that scale for Now and pointer edits. Establish split-pane sizes before drawing, and redraw on divider release/keyboard resize.
- Checklist disclosure uses transient view-owned date/entry keys; never persist it. Disclosure events stay out of task click/drag handlers, and nested checkbox mutations remain unchanged.

- Day timeline fitting observes the actual timeline viewport, not only the outer leaf. Disconnect its observer before rebuilding/closing; defer updates while gestures are active. Keep fitted drawing and pointer scales identical.

- Horizontal calendars floor their effective zoom at the pane-fitting scale; use horizontalZoom for both drawing and scroll anchoring. Reserve Week scrollbar space before measuring its time axis.

- fittedVerticalScale floors calendar height at its viewport for both full-day and cropped hours. Retain normal full-day density above that floor, and use the effective scale for vertical zoom anchoring and task geometry.

- Palette view commands preserve the selected date and reuse the active planner before another existing planner; create a main tab only if none exists. Today preserves the current mode. Availability checks must not open panes; honor disabled Day Timeline/Week Horizontal settings.

- TaskTime is the visible product name. Preserve the `tasktime` plugin/package ID, the community-ready command IDs (`open-sidebar`, `open-main-pane`) and existing view IDs, CSS hooks, settings schema, default `TaskTime` note heading and legacy recovery filenames/content as the standalone plugin identity.

- The build embeds LICENSE and THIRD_PARTY_LICENSES.md in main.js. Keep notices for retained adapted code and bundled dependencies; audit esbuild metafile inputs before adding or removing dependency notices. Do not attribute removed features as included.

- `prioritiesEnabled` defaults to false, including for saved settings without that field. Hide the dialog selector and priority presentation when disabled; retain configured mappings and preserve every existing tag in note edits. Use domain/priority.ts for interpretation and effective display mappings.
