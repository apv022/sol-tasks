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
