# Live TaskTime checks on macOS

Run these commands from the repository root with Obsidian installed in /Applications. Supply the directory of an installed, trusted Journals plugin.

```sh
npm run build
node tests/desktop/run.mjs "/path/to/vault/.obsidian/plugins/journals"
```

The runner launches two temporary Obsidian profiles in sequence, one for Daily Notes and one for Journals. It copies only the three plugin release files from each plugin and supplies synthetic notes and settings. It requires no CLI and does not change the CLI preference. The test plugin runs only when the vault path matches the temporary directory assigned at launch.

Keep the desktop session available. Before launching Obsidian, the runner uses the development dependency `classic-level` to initialize plugin consent for the random vault ID in each new, disposable Electron profile. Only the copied Journals and TaskTime releases and the generated QA plugin are enabled. The runner refuses an existing storage database and never changes the regular Obsidian profile. This storage format is specific to the desktop host. If a future version prompts, check that it identifies the generated TestVault. If no plugin startup signal arrives within 25 seconds, the runner closes and reopens the same temporary profile once. It never retries after a test has started. The runner waits up to four minutes on the retry and reports the last stage it reached. It closes only the child process it launched. It removes successful profiles and prints the temporary directory for diagnosing failures.

The editor checks cover disclosure, title and subtask keyboard handling, suggestion acceptance, category shortcuts, inline validation, duplicate submission, simulated write failure and retry, duration presets, custom minutes, midnight, all-day switching, task defaults, explicit event selection and a saved 45-minute task.

The link checks follow an aliased note from Day and Week Blocks and from their hover tooltips. In the main pane and sidebar, the mobile Quick Add checks simulate a keyboard resize after the form scrolls away from Name. They verify the focused field is visible at each phone width and that Enter displays the accepted link while retaining the Markdown draft. Physical keyboard animation on iOS still requires device testing.

The time strip checks cover compact height, expanded charts and fitting across all periods. Focus checks cover the countdown ring, task completion and waiting for tomorrow’s entry.

Cycle checks cover direct dismissal to Overview, optional Insights navigation and the panel button at the edge of the tab row. The appearance checks count menu openings while changing layouts with mouse and simulated touch.

The navigation checks measure Today alignment and caption fit across desktop and simulated phone widths, including Minimal Blocks, Week ranges and 4-, 12-, 13-, 26- and 52-week cycles spanning New Year. The planner checks verify adjacent timer and Focus controls on desktop and in simulated native mobile menus across Day, Week and Cycle. The Week checks cover repeat taps to close both panels, date selection without paging, the selected-day pane, shared Weekly Tasks folding, category strip order and mobile header icons. The calendar checks measure overlap separation in both orientations, day column alignment, sticky headers, equal row heights and joins between consecutive rectangular blocks.

The appearance checks exercise category chips, task checkboxes, event diamonds, checklist disclosure and progress, wiki link aliases, and tooltip dismissal and suppression while dragging.

The first launch dispatches synthetic pointer events in all seven scheduling surfaces, verifies that 04:00–06:00 prefills 120 minutes and checks that canceling leaves no draft or new note. It also checks calendar browsing, canceled and confirmed creation, the series editor, inherited skips, exception editing, stopping, month ends and the reviewed today command. It also edits the rules note while Create repeat rule is open and verifies that saving preserves the edit, adds a weekly rule with an indented bullet, closes the dialog and creates no Daily Note. The rule dialog check verifies a Friday start, Tuesday-only meetings and live updates for count and end date. The settings check verifies the 15 settings pages, opens Repeating activities and toggles automatic copies to verify that related controls appear only when relevant. The runner deletes a synthetic rules note, checks folder suggestions and the live path preview, then verifies confirmed recreation. Editing a moved copy leaves the rules note unchanged.

Future-note checks cover a manually renamed Daily Note and a note created by the Journals API. With calendar previews and today’s automation off, each receives one task and one event. The runner adds more templates and invokes the open-note command to test cancellation, conflict exclusion and duplicate prevention.

The priority check switches a task to an event and back, verifies selector visibility and changes between a Tasks emoji and a tag while preserving unrelated text. In each single-format mode it also checks that an existing marker from the other format appears as the current value, can be replaced and can be cleared.

Day checks cover both Now and Next positions, disclosure, sticky panel actions, keyboard focus, All-day placement and minute-column alignment at every block interval in simulated mobile and desktop panes.

The runner checks keyboard navigation, toolbar alignment across layouts at widths from 280 to 1000 px, style isolation and selected controls under both light and dark Obsidian themes. It checks shared legend highlighting, category editing and the one-time picker with Paint hidden. Each temporary vault uses Journals for both periods during a round trip from a scheduled block to Weekly Tasks and back with a tagged parent and nested checklist. The runner verifies the time-first Quick Add dialog with both Paint visibility settings on the Clock and all four timelines, including exact Markdown undo. It checks tag colors on Clock arcs, Day and Week timelines, lists, Cycle date markers, the monthly agenda and Focus mode. It also checks Day and Week Blocks, first-tile label placement, returning scheduled blocks to All-day with mouse and simulated touch, canceling creation on another date, painting a two-tile event and a task in the free half of an hour, exact Markdown restoration after each stroke, copy and undo, and an expandable time strip. It simulates mobile navigation, long presses and the task sheet. It checks live appearance previews, adding multiple named categories, overriding tag suggestions, checking category layout at narrow and wide widths, switching palettes, selecting preset and custom colors, removing and restoring rows, confirmed tag updates and saved preferences after restart. Focus mode checks cover a ticking countdown, note links, checkbox completion and switching to an event.

The Daily Notes run opens the settings index and all 15 pages with mobile styling at 320, 360, 375, 390 and 430 px in light and dark themes. It checks expanded previews, control dimensions, row overflow, weekend selection layout, time input placement, day slices, long category names, aligned subcategories, action placement during edits and additions, the shared note source and a missing repeat note.

The settings check also saves 08:30–17:07 through native time inputs and checks both minute values after restart.

A second launch verifies that the copy survives and startup creates a due event only once. Each run uses the installed desktop application and the actual provider. The QA plugin drives TaskTime’s dialogs and command callbacks and checks Markdown and calendar data. Simulated touch and narrow layouts run in desktop Obsidian. Physical iOS and Android testing remains separate.
