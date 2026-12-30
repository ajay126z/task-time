# Performance and accessibility checks

## Reproduce the workloads

Run `npm test -- --cache=false tests/performance.test.ts --disableConsoleIntercept --reporter=verbose` to print the timings. The tests assert read counts, entry counts, cache reuse, correct conflict detection and update routing. Timing varies by machine and workload.

The following sample used Node 24.22.2 with an in-memory vault. It excludes disk access, indexing, provider discovery and the 300 ms edit debounce.

| Workload | Sample elapsed time |
| --- | ---: |
| Load 10,000 daily dates with one task each | 32.3 ms |
| Update one cached note among those dates | 1.0 ms |
| Parse a 20,000-line Daily Note with 5,000 tasks and 15,000 children | 9.1 ms |
| Expand 500 daily rules over 42 dates, 21,000 occurrences | 60.3 ms |
| Repeat that projection with unchanged inputs | 0.8 ms |

The single edit issued one Daily Note read. An unrelated edit issued zero. A prose edit below the last task caused no planner refresh. Creating, deleting and renaming files still requires broader discovery. The service keeps visited dates in memory for the lifetime of the plugin.

## Annual Cycle refresh

Run `TASKTIME_BENCH=1 npm test -- --cache=false tests/weekly-view.test.ts -t "annual Cycle" --disableConsoleIntercept` to measure both Overview layouts. Each of 365 dates has 24 timed tasks and one all-day task. The test verifies one timed lookup and one all-day lookup per date, then changes completion and refreshes to check that the totals update.

A sample run with 9,125 tasks took 22.7 ms in Grid and 18.0 ms in Calendar. These are single refreshes using the test DOM. They exclude note loading, browser layout, paint and device input latency. The assertions check lookup counts and results independently of elapsed time.

## Desktop checks

On macOS, build the plugin and run the following with local paths to installed plugins and themes.

```sh
node tests/desktop/run.mjs "/path/to/plugins/journals" "/path/to/themes/Minimal" "/path/to/themes/Things"
```

The runner uses temporary vaults, loads local theme stylesheets, and checks Daily Notes and Journals separately. The monthly Cycle benchmark injects 24 timed entries per day into a 31-day continuous agenda. It measures rendering and refresh with 744 tasks, verifies that the agenda retains a 500-pixel offset and checks that keyboard focus returns to the selected date.

The desktop checks cover keyboard navigation, selected date focus, simulated touch, narrow toolbar overflow, and the contrast of selected view text against its computed background. The selected view uses the theme’s normal text color. Past activity labels retain full opacity. Custom category colors, every control state, screen readers and physical devices still need separate review.

| Theme | Light | Dark |
| --- | ---: | ---: |
| Obsidian 1.16.2 default | 15.91:1 | 12.19:1 |
| Minimal 9.1.4 | 19.17:1 | 9.91:1 |
| Things 2.2.6 | 15.91:1 | 11.59:1 |
