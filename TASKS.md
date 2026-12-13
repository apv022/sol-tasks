# TASKS.md

Open work for this repo. Canonical with AGENTS.md: read both first. Work on the default branch,
keep this list current in the same commit as the work, and delete a task when it is done.
Report on finishing: final SHA, checks run with counts, remaining risks, manual phone steps,
and anything Sol (Codex) must pin or provide.

## Tasks · reliable range selection and group actions

Repo apv022/sol-tasks. The browser fixture (testdata/dates.json, 2d5cac5) is merged. Own ui/app.js, styles, relevant markup and test/. Preserve current drag ordering, task details and recurrence.

Separate the focused task and selected ID set. Shift-click selects a visible range from an anchor. Ctrl/Cmd-click toggles. Ctrl/Cmd+A selects visible tasks only while list focus is active. Escape clears. A pointer drag from an empty list gutter selects intersecting visible rows with a small movement threshold and edge scrolling. Never hijack existing task reorder, checkboxes, links, editable titles, details or touch scrolling. Touch uses an explicit Select control and tap toggles.

Right-click inside a selection keeps it. Outside it, target only the clicked task. Use the same actions for overflow, keyboard and long press. Offer only operations valid for the entire selection. Start with complete and move if safe. Never assume completing a recurring task is equivalent to editing every occurrence. Confirm destructive counts. Use existing action calls and capture the target IDs before the first await. If one item fails, keep failures selected with a useful count. No optimistic all-success. Filter stale IDs after live changes and clear on list navigation.

Cover filtered order, disappearing anchor, smart lists, partial failure, subtasks, recurrence, switching lists mid-operation, keyboard focus, native text selection and drag reorder. Include a regression test for the fixture and ensure all date tests still execute.

### Status (2026-12-13)

Step 1 of 3 landed: the selection model (`ui/selection.js`) and group-action logic (`ui/group.js`),
pure modules with no DOM, and their browser tests (`test/selection.test.js`, 12 tests). Not wired
into the UI yet.

- Selection keeps focus, anchor and the selected ID set apart; Shift ranges use visible order
  (filtered rows never join), Ctrl/Cmd toggles, select-all is visible rows only, a vanished anchor
  falls back to the focus and then to the clicked row, live changes prune hidden IDs.
- Group actions: only operations valid for the whole selection (complete when all open, reopen
  when all done, move when every task is writable and none is a subtask without its parent; a
  subtask whose parent is selected rides along). One call per task, in order, on IDs copied before
  the first await; failures reported per task and kept selected.
- Checks: `make check` passed (gofmt, go vet linux and darwin, `go test -race`). New Go test
  `TestBrowserSuiteRunsEveryTestFile` fails if test/index.html stops importing a test file or
  make browser-test stops copying testdata/.
- `make browser-test` NOT run: no browser on the machine this was written on. As a stand-in the
  browser suite ran under Node: 16 of 16 passed (12 selection, 4 dates). That is not a browser run.

Next: wire selection into ui/app.js (clicks, keys, menus, touch Select mode, complete and move),
then the gutter marquee with edge scrolling.
