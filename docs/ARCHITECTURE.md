# TaskTime architecture

TaskTime combines Daily Notes, optional Weekly Notes and an optional Markdown repeat rules note. Series IDs and original occurrence dates persist in Markdown. Display IDs, caches, selection and drag state are transient. `data.json` contains configuration only. Zoom preferences use vault-specific local storage.

## Timed entry formats

The configuration allowlist persists `timedTaskFormat`, defaulting to `mixed`. The note parser derives `plainBullet` from the parent line and omits `done` for plain bullets. The task service filters timed entries in single-format modes. Mixed mode accepts both markers and resolves the write format from the explicit dialog choice, falling back to the existing entry. Context menu conversions use the same guarded daily and weekly edit methods as the dialog. For a type-only edit, `editedLines` changes only the parent checkbox in the guarded source line and preserves all child lines. New entries default to checkbox tasks. Overlap checks still inspect the full source. Changing the format invalidates cached entries and outstanding writes. Lists and Month use `completionCounts` to exclude bullets while calendar occupancy uses all timed entries.

## Repeat metadata in the editor

`ui/repeat-preview.ts` uses Obsidian’s CodeMirror view to replace valid repeat suffixes on visible task and event lines in Live Preview. It skips fenced examples and keeps trailing block IDs. The extension only changes rendering. The `hideRepeatMetadata` preference controls registration independently of repeat scheduling.

## Repeat storage

The configuration allowlist contains only `repeatsEnabled` (default false) and `repeatNotePath` for this feature. An empty path means no selection. `ui/repeat-settings.ts` lists Markdown files only when the picker opens. `core/repeat-path.ts` validates relative paths. Vault rename events follow the selected note and its parent folders. No rule index is stored in plugin data.

`notes/repeat-rules.ts` reads fenced templates using the daily Markdown grammar. A malformed block or duplicate rule ID fails validation. `notes/repeat-link.ts` reads the pair of series ID and original date without changing transient task IDs. The note writer retains that pair when changing a parent line, including when repeats are disabled.

`application/repeat-storage.ts` owns confirmed creation and explicit read-only checks. It compares expected saved destinations with references found on the dates named in the rules, including skipped dates. Unrecorded links and missing or duplicate copies can indicate interrupted writes. There is no background vault scan, automatic repair or automatic note creation. A move to an unlisted date cannot be discovered by this bounded check.

### Recurrence calendar

`domain/recurrence.ts` checks each requested local calendar date against the same cadence used for occurrence validation. It counts calendar days across daylight-saving changes and skips nonexistent monthly dates. The rule controls the week boundary independently of the visible Week page.

`application/recurrence-service.ts` reads one rules snapshot per sync batch and merges each requested day on demand. The original series ID and date suppress saved, skipped, pending and already linked occurrences. A moved copy uses the actual Daily Note location and keeps its original identity. The display cache is invalidated on note reads and rule refreshes. Only real note entries enter the writable cache. The service checks occupied times against fresh rules before offering to create a missing note and again against the destination text before saving.

```mermaid
flowchart LR
  R[Selected rules note] --> C[Calendar dates]
  D[Daily Notes or Journals] --> N[Stored entries]
  C --> M[Merge by series and original date]
  N --> M
  M --> F[Apply format filter]
  F --> V[Day, Week, Month and Time Blocks]
  N --> W[Guarded edits]
```

### Series management

`ui/series-manager.ts` groups earlier versions under the current rule. The editor uses the template and remaining count. `domain/recurrence.ts` calculates the calendar position independently of exceptions. `notes/repeat-pattern.ts` jumps to the requested period for previews and handles same-date and last-day monthly patterns.

`notes/series.ts` closes the current rule with an exclusive `stop` and appends a successor with a new ID and a `previous` reference. The task service serializes both changes in one guarded rules-note update. A stale snapshot, malformed chain or pending recovery prevents the split. The parser rejects cycles and branches. Saved entries retain their original IDs. Later segments inherit suppressed original dates in memory. Restoring a skip updates its owner, so no duplicate list of exceptions needs to be synchronized. A split never writes Daily Notes.

The reviewed today command uses individual guarded saves, excluding conflicts. Each entry commits independently. Cancellation keeps earlier commits.

### Repeat transaction boundary

`ui/repeat-editor.ts` builds the schedule using `notes/repeat-pattern.ts`, which validates through the Markdown parser and previews the first dates. The task service attaches a new series to the first entry in place or creates it after confirmation. A pending first save carries a `new:` scope. Preview expansion pauses until the write commits or recovery confirms the outcome. If no linked first entry survived, confirmed recovery stops the unfinished series.

A planned occurrence carries the original date, series ID and a transient snapshot of the selected path, pattern and template. Before materializing it, the queue verifies that snapshot and checks for a conflicting saved, pending or skipped record. It writes only to the destination Daily Note. Skip, undo and stop use guarded rules-note updates. The exclusive `stop` cutoff affects projections while preserving the identity of saved copies. `notes/repeat-record.ts` validates the original date and edits the affected fence. `application/repeat-transaction.ts` checks identities, provider scope and source and destination references. Mutations and confirmed repairs use the same queue as ordinary note operations.

1. Check the series ID and original date against the rule, existing saved or skipped dates, and any unfinished operation. Validate the source and destination against the current provider. Confirm any required note creation before writing linked data.
2. Reserve a change using a temporary `pending` field in the rule. The field records the original date, intended destination or skip, provider, heading and encoded file paths. The existing saved entry retains the prior location.
3. Write the destination first, then remove the source for a move. A deletion removes the source and records a skip. Validate exact text using Vault.process and compare the completed writes before finalizing the saved or skipped fields.
4. On a known failure, reverse only writes that still match. Stop rollback on concurrent changes. An uncertain write outcome calls for inspection rather than destructive retry. A lost acknowledgement after final commit cannot create another instance with the same key.
5. On startup, read the configured rules note if enabled and warn about unfinished operations. Review recovery compares actual linked copies, asks for confirmation, checks snapshots again and conditionally updates only the rule note.

Writes are serialized locally. Obsidian Sync cannot supply a cross-device atomic transaction. Manual duplicates outside the checked paths are outside this guarantee. A newly created provider note can remain empty after failure. TaskTime never deletes that file during rollback.

### Phase 0.1 verification

Automated fault injection covers failures before each write, lost acknowledgements, changed snapshots, failed rollback, conflicting provider settings, skipped dates, duplicate retries and interrupted moves. See `tests/repeat-transactions.test.ts` and `tests/repeat-storage.test.ts`. The [live desktop checks](../tests/desktop/README.md) exercise both Daily Notes and Journals in isolated vaults, including a full app restart.

An isolated Obsidian 1.15.1 desktop vault with core Daily Notes and Journals 3.8.0 exercised the storage service using synthetic checkboxes with nested items. The live harness interrupted moves from December 31 to January 1 and January 31 to February 1 by throwing after a successful source write. After restarting the app, the harness approved the recovery callback and verified the original key, destination and rejected duplicate retries for each provider. SHA-256 checks of the synthetic Daily Notes before and after the second restart matched. This verifies the desktop storage paths. The confirmation dialog itself and mobile UI were not exercised by the harness.

## Module map

| Location | Responsibility |
| --- | --- |
| `src/main.ts` | Plugin lifecycle, configuration persistence, workspace routing, dialogs and a stable public facade for task operations. |
| `src/application/` | Command registration and `TaskService`: read caches, serialized guarded mutations, note creation confirmation and projection refresh. |
| `src/core/` | Shared task/configuration types and the configuration persistence allowlist. |
| `src/domain/` | Pure scheduling, date/week calculations, visible-hour constraints, priority interpretation, validation and display data. No Obsidian or DOM calls. |
| `src/notes/` | Markdown parsing, heading boundaries, nested items and exact-entry replacement helpers. No vault writes. |
| `src/integrations/` | Daily/Periodic Notes and Journals lookup/creation. Weekly provider access is separate from weekly Markdown parsing. |
| `src/ui/` | Planner view, settings, task dialog, nested editor, note-link suggestions, task actions and reusable task presentation. |
| `src/ui/planner/` | Toolbar, task lists, calendar bindings and pane resizing, connected through typed live view adapters. |
| `src/ui/calendar/` | Clock, horizontal timeline, Week and Month renderers; fitting, zoom, pointer interactions and drop previews. |
| `tests/` | All automated tests. `tests/support/obsidian.ts` is the runtime resolution stub; individual integration tests mock the host APIs they use. |
| `docs/` | Architecture and user-interaction design documentation. |

The entry point remains `src/main.ts`. There are no compatibility wrapper files at the old flat source paths. Imports reference the owning module directly. References from UI modules to the plugin class are type-only where possible; mutation callbacks use the plugin facade, which delegates to `TaskService`.

```mermaid
flowchart TD
    Host[Obsidian lifecycle and commands] --> Main[src/main.ts]
    Main --> Core[core: types and configuration]
    Main --> UI[ui: planner, dialogs and settings]
    UI --> Calendar[ui/calendar: renderers and gestures]
    UI -->|task mutation requests| Main
    Main --> Service[application: TaskService]
    Main --> Commands[application: command registration]
    UI --> Components[ui/planner: composition helpers]
    Service --> Providers[integrations: note providers]
    Service --> Notes[notes: Markdown parsing and edits]
    Notes --> Domain[domain: scheduling and validation]
    Calendar --> Domain
    UI --> Domain
    Core --> Domain
    Providers --> Vault[(Obsidian vault)]
    Service -->|guarded reads and writes| Vault
    Main -->|configuration only| JSON[(data.json)]
```

## View composition and state ownership

`domain/weekly.ts` separates the full planning week (`weekDays`) from the dates displayed in Week (`visibleWeekDays`). The planner adapter in `ui/planner/week-display.ts` uses `Platform.isMobile` to choose `mobileWeekDaysShown` or the existing desktop `weekDaysShown`. Calendar layouts, list groups, Time Blocks, date selection and weekly scheduling menus share this filter. For one to six consecutive days, the view keeps a transient page start separate from the selected task date. Arrows shift that start by the device’s page size. The view synchronizes the first date’s calendar week plus any visible dates across the boundary. The Weekly Note belongs to the first displayed date, and its scheduling menu filters out dates from other weeks. Cross-note validation retains calendar-week boundaries.


`ui/view.ts` remains the Obsidian view entry point. It owns lifecycle, layout composition, selected date, separate Day and Week zoom scales, scroll positions, disclosure state and active interactions. `ui/planner/context.ts` describes a live adapter to that state; each component accepts a narrower `Pick` of the fields and callbacks it uses. Getters and setters retain live state across event callbacks rather than copying a render-time snapshot.

- `main.ts` routes Day, Week, and Month shortcuts to a sidebar leaf. It reuses either sidebar and creates a right sidebar leaf when needed. Explicit main-pane commands use a separate path.
- `period-nav.ts` renders one pair of arrows and a compact date picker for the active view. The continuous Month agenda updates the navigation label and date picker in place to preserve scroll position.
- `toolbar.ts` builds navigation and layout controls and converts each view’s rendering scale to a percentage of its own default.
- `icon-button.ts` provides Obsidian icons, accessible names, and tooltips for toolbar and task-list actions.
- `task-lists.ts` renders daily, weekly and weekly-note task sections, actions and list drop targets.
- `calendar-bindings.ts` wires view state and task operations into the existing calendar renderers, including scroll restoration and timeline observers.
- `ui/calendar/axis.ts` formats time labels and reserves room for the configured end hour on horizontal axes.
- `ui/calendar/timed-touch.ts` distinguishes taps from holds in the horizontal and vertical task renderers. The Clock shares the hold threshold and captures pointer events on its stable SVG while arcs are repainted. Touch starts mark the view busy until release or cancellation so note refreshes cannot replace the active block.
- `pane-resize.ts` handles pointer and keyboard resizing with view-owned ratios.

When adding or moving a task, `application/task-service.ts` selects the destination note’s heading name, level and separator preference. `notes/note-store.ts` applies the format only when `sectionLines` finds no matching heading. Reads and guarded edits use the existing section boundaries regardless of the preferred creation level.

The UI modules delegate task persistence to the task service. The public plugin methods remain stable delegates, so dialogs, views and integrations continue to use the same operations. One service instance owns the queue and caches for the plugin lifetime; extracting render components does not create additional queues or copies of task state.

## Time block calculation

The planner strip uses periodBlocks and timeBlocks in `src/domain/time-blocks.ts`. Future dates use a null minute. Past dates skip the calculation. `visibleHours(timeBlockHours(data))` provides the shared calculation range. Day, Week and Month use the same saved timer state. The Month toolbar checks the effective Month duration, day-hours switch and timer link before showing the button. When `timeBlocksFollowTimer` is false, calculations use the full 24 hours for each displayed day regardless of calendar visibility. Disabled day hours always yield a full day. Block 1 begins at the window start and the end is exclusive. Each timed interval marks the blocks it touches, counting overlaps once. The existing timer updates this preference for all layouts.

`configuration` copies a legacy `blockDuration` into missing view settings and allowlists only day, week and month in `blockDurations`. A zero value disables that view. `viewBlockDuration` resolves the master switch and the view choice before rendering.

The visibility controls in `ui/planner/visibility.ts` share callbacks between desktop buttons and the native Obsidian menu. The saved `desktopViewOptions` value selects individual buttons, a menu or automatic sizing. CSS uses the pane width in automatic mode and always shows the menu on mobile. The toolbar checks the master switch and configured duration to keep the visibility button accessible while hidden. The allowlisted `hideTimeBlocks` flags for Day, Week and Month suppress the effective duration in `viewBlockDuration` without changing saved durations.

The dial calculates planned time for the visible ring independently of the time strip. The configuration allowlist stores `timeBlocksEnabled`, `timeBlocksFollowTimer`, `blockDurations`, `daySlicesEnabled` and the validated `daySliceSchedule` text. Calculations never write to notes or depend on calendar grid settings.

The planner's `block-summary.ts` calls `periodBlocks` with the selected Day, the current Week page dates or the in-month dates from `monthDays`. When `excludeMonthBlockWeekends` is enabled, the Month summary filters dates through `isWeekend` before aggregation. Month cells use the same predicate for availability only. The agenda and note reads still include every date. Each displayed date contributes one planning window to the denominator. Past dates contribute that full duration to elapsed time. Today contributes minutes since the window start, clamped between zero and the window duration. The period total equals the included minutes divided by the view's duration. When today has an active block, the current number is one plus elapsed minutes divided by duration and rounded down. Excluded dates and times outside the planning window have no current number. Only present and future dates need cached timed plans. The summary reuses the planner's minute refresh and stores no totals.

`domain/day-slices.ts` validates the midnight start and strictly increasing minute boundaries. It intersects each slice with the planning window and uses `rangeBlocks` to count blocks relative to the same start hour as the daily totals. Each slice includes block starts from its start up to, but excluding, its end. The Day view keeps expansion state in memory. Month date tooltips use the same daily calculator and the tasks already loaded for each cell.

## Reads and projections

1. A view selects a day, week or month and requests the corresponding note dates.
2. The configured provider resolves existing files. Background reads never create notes and never silently switch providers.
3. The Markdown helpers identify timed entries, untimed checkboxes and nested items. Weekly entries are restricted to their configured heading.
4. The task service holds in-memory projections and refreshes open views. Renderers receive task data and callbacks, not ownership of persistence.

Daily timed entries come from the configured schedule heading. Untimed top-level Daily Note checkboxes appear as all-day tasks. Indented checkboxes/bullets remain children of their parent. Weekly task text may contain dates, but those dates do not automatically schedule a daily task.

`notes/weekly-store.ts` owns weekly heading scoping and exact-entry lookup. `integrations/weekly-notes.ts` owns Periodic Notes/Journals weekly file access. `domain/weekly.ts` owns week boundaries, week numbers and transient weekly endpoint keys. `domain/priority.ts` owns priority tags independently of week calculations.

## Writes and conflict handling

All task changes pass through `TaskService`’s serialized mutation queue. A task ID identifies an in-memory read, not a persistent database record. Before changing a note, the plugin re-reads it and locates the exact original entry. Missing or ambiguous matches fail rather than guessing.

```mermaid
sequenceDiagram
    participant UI as Dialog or calendar
    participant Main as TaskService
    participant Provider as Note provider
    participant User as User
    participant Vault as Vault
    UI->>Main: Move task to another note
    Main->>Vault: Re-read source and validate original entry
    Main->>Provider: Resolve destination
    alt Destination does not exist
        Main->>User: Ask to create note
        alt Approved
            Main->>Provider: Create via selected provider
        else Canceled
            break Note creation declined
                Main-->>UI: Keep task at source
            end
        end
    end
    Main->>Vault: Re-read destination and validate placement
    Main->>Vault: Write destination with exact-text guard
    Main->>Vault: Remove source with exact-text guard
    alt Source changed during the move
        Main->>Vault: Roll back destination only if still unchanged
        Main-->>UI: Report conflict for review
    else Move completed
        Main->>Main: Refresh note projections and views
    end
```

The cancellation branch ends the operation before destination reads/writes. Creation may include provider-owned template/path prompts. Rollback is conditional and never overwrites an intervening external edit. The task and its nested content move together. TaskTime preserves Tasks metadata as text. Its own repeat engine reads the selected rules note and never invokes Tasks recurrence or completion-date automation.

`ui/settings.ts` returns named, grouped settings definitions for Obsidian 1.13.4+ search indexing. Custom render callbacks preserve provider lookup, validation and configuration-only persistence. Building definitions has no write or provider-query side effects; async journal lookups start only when their rows render and ignore detached rows.

`ui/calendar/drag-lifecycle.ts` tracks active timed gestures. View disposal cancels them without committing a drop and removes document listeners. `ui/confirm-action.ts` provides destructive-action confirmation with cancellation on Escape or dismissal.

## Configuration versus transient state

`core/config.ts` normalizes and allowlists saved fields. New options must be added to `core/types.ts` and to this allowlist; never serialize a view or task object.

The `activeDayHours` helper in `domain/hours.ts` returns no range while day hours are disabled. Calendar rendering, zoom, scrolling and drag bounds use this effective range. The stored start and end hours and visibility preference survive disabling the feature.

- Persisted: providers, journals, heading names, levels and separator preferences, week start, visible day count or workweek, weekend shading, enabled features, layout preferences, Weekly Tasks visibility, separate Day and Week all-day visibility, visible hours, priority settings and grid styling.
- Day and Week scales use Obsidian’s vault-local storage keys `tasktime:zoom:day` and `tasktime:zoom:week`. New views validate and clamp stored scales. Zoom changes save only the active scale without triggering a settings write or note refresh. If local storage is unavailable, zoom still works for the open pane.
- Transient: selected date, scroll, draft tasks, selection/drop previews, note projections, checklist disclosure and individual all-day section folds.
- Markdown: task names, times, checkboxes, tags, links and nested content.

`prioritiesEnabled` defaults to **false**, including when an older settings file has no such field. Explicit opt-in persists. Disabling priorities hides the dialog selector and priority presentation. Stored tag mappings and note text are retained. `effectivePriorityTags()` supplies an empty mapping to renderers while disabled; it does not alter the saved configuration.

## Build, tests and distribution

- `npm run lint`: official Obsidian recommended rules across production source, manifest, package metadata and license, with zero warnings permitted.
- `npm run release`: lint, all tests, production build, and validated loose assets/checksums under `dist/<version>/`.
- `npm run build`: type-check `src/` and `tests/`, then bundle only `src/main.ts` into `main.js`.
- `npm test -- --cache=false`: discover `tests/**/*.test.ts` through Vitest.
- The Obsidian runtime remains external. The build embeds `LICENSE` and `THIRD_PARTY_LICENSES.md` in the generated bundle.
- Install packages contain `tasktime/main.js`, `tasktime/manifest.json`, `tasktime/styles.css`, `tasktime/LICENSE` and `tasktime/THIRD_PARTY_LICENSES.md`.

Tests cover pure scheduling/Markdown logic, provider routing, guarded mutations, drag/zoom geometry, dialogs, view navigation and configuration. Priority tests exercise both daily and weekly dialogs with the feature enabled and disabled, including preservation of existing tags and nested content. Mock-host tests do not replace testing inside a real Obsidian vault.

## Extending the plugin

Put time/date or validation rules in `domain/`, Markdown transformations in `notes/`, and host/provider operations in `integrations/` or the mutation coordinator. Keep renderer callbacks narrow and route every edit through existing guarded mutations. Add tests under `tests/`, update this module map if responsibilities change, and keep source paths in third-party notices accurate.
