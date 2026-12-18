# Live Phase 3 checks on macOS

Run these commands from the repository root with Obsidian installed in /Applications. Supply the directory of an installed, trusted Journals plugin.

```sh
npm run build
node tests/desktop/run.mjs "/path/to/vault/.obsidian/plugins/journals"
```

The runner launches two temporary Obsidian profiles in sequence, one for Daily Notes and one for Journals. It copies only the three plugin release files from each plugin and supplies synthetic notes and settings. It requires no CLI and does not change the CLI preference. The test plugin runs only when the vault path matches the temporary directory assigned at launch.

Keep the desktop session available. If Obsidian presents a startup prompt, verify that it belongs to the generated TestVault before proceeding. If no plugin startup signal arrives within 25 seconds, the runner closes and reopens the same temporary profile once. It never retries after a test has started. The runner waits up to four minutes on the retry and reports the last stage it reached. It closes only the child process it launched. It removes successful profiles and prints the temporary directory for diagnosing failures.

The first launch checks calendar browsing, canceled and confirmed creation, the series editor, inherited skips, exception editing, stopping, month ends and the reviewed today command. It also edits the rules note while Create repeat rule is open and verifies that saving preserves the edit, adds a weekly rule with an indented bullet, closes the dialog and creates no Daily Note. The editor check toggles repeat metadata in Live Preview and compares the underlying Markdown before and after. A second launch reads back the series history and saved exception. Each run uses the installed desktop application and the actual provider. The QA plugin drives TaskTime’s dialogs and command callbacks and checks Markdown and calendar data. It does not test physical pointer gestures or mobile layouts.
