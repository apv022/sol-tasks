# TASKS.md

Open work for this repo. Canonical with AGENTS.md: read both first. Work on the default branch,
keep this list current in the same commit as the work, and delete a task when it is done.
Report on finishing: final SHA, checks run with counts, remaining risks, manual phone steps,
and anything Sol (Codex) must pin or provide.

## Beta 9: mobile “Today” task lands on tomorrow after sync

- [ ] **APV’s beta 8 report (Dec 13 evening, local):** creating a task for Today on the phone
  made it appear under both Today and Tomorrow, but both section headings said Today. It synced
  to the laptop, where APV found it scheduled for Tomorrow rather than under Today. APV referred
  to mobile Notes; reproduce there if it can create a task, and compare with creation in Tasks.
  The exact entry point, whether there are two stored task IDs, and the cause are unverified.
- [ ] Reproduce with disposable data on mobile and desktop when local date and UTC date differ
  (e.g. 8:43 p.m. on Dec 13 at UTC−07). Compare the date sent at creation, the synced record and
  task ID, and the date/label of each rendered group. Test local midnight and refresh/reconnect.
  A Today task should stay on the intended local calendar date, show once on both devices under
  the correct label, and become overdue when appropriate without changing its saved date.
  Preserve existing tasks; don't automatically delete duplicates or change stored dates.

## Beta 8: phone list launcher (local)

The open-list header uses the shared Sol switcher when the sidebar is hidden. New 320 and
360 px assertions passed in Chromium (37/37) and Firefox. The clean Firefox baseline already
reports an intermittent fixture load and CSP warning. Native Android Back and launch remain
unverified. Not pushed or pinned.

## Tasks · quiet UI: phone check pending

**Physical Android beta 8 (APV):** selecting multiple tasks, then Actions → Mark as completed,
worked. The route was not obvious on first try; retain a clear completion label in the selection
UI during the beta 9 polish. This does not cover reorder or recurring tasks.

Done 2026-12-13 (desktop browser simulation only, headless Chromium; no emulator, no device): the
lists are flat rows (smart lists are no longer a tile grid; the open list or smart list is a soft
fill, no accent block or ring); titles and counts are neutral; the quick-add bar and the one
selection bar are flat fills, no shadow, no glass. The bar shows only while something is selected
(now from the first selected task, not the second) and replaces quick add; Actions is its one
primary button. Selected rows are a soft fill plus a checked ring, no leading accent bar. At 320px
the bar is one row ("1 selected", Select all, Actions, Done). Selection model, recurrence, drag
reorder, Select mode, marquee and keyboard are untouched (all 33 earlier tests pass). Playbook
checklist.html walked: flat surfaces, accent only for the primary action, selection and focus (the
list colours stay on checkbox rings and list discs, as list identity).

- make check: all Go tests pass. make browser-test (SOL_BROWSER = headless Chromium wrapper
  dropping the Firefox flags): PASS 35 (33 before + 2 in test/quiet.test.js, run in a 320px and a
  360px frame on long titles: bar hidden with no selection, shown with one, no sideways overflow).
- Manual phone checks still to do: Select mode and the one-row bar on a real 320/360px phone,
  long press menu, soft keyboard over quick add, swipe actions, 200% zoom.

## Tasks · reliable range selection and group actions

Repo apv022/sol-tasks. The browser fixture (testdata/dates.json, 2d5cac5) is merged. Own ui/app.js, styles, relevant markup and test/. Preserve current drag ordering, task details and recurrence.

Separate the focused task and selected ID set. Shift-click selects a visible range from an anchor. Ctrl/Cmd-click toggles. Ctrl/Cmd+A selects visible tasks only while list focus is active. Escape clears. A pointer drag from an empty list gutter selects intersecting visible rows with a small movement threshold and edge scrolling. Never hijack existing task reorder, checkboxes, links, editable titles, details or touch scrolling. Touch uses an explicit Select control and tap toggles.

Right-click inside a selection keeps it. Outside it, target only the clicked task. Use the same actions for overflow, keyboard and long press. Offer only operations valid for the entire selection. Start with complete and move if safe. Never assume completing a recurring task is equivalent to editing every occurrence. Confirm destructive counts. Use existing action calls and capture the target IDs before the first await. If one item fails, keep failures selected with a useful count. No optimistic all-success. Filter stale IDs after live changes and clear on list navigation.

Cover filtered order, disappearing anchor, smart lists, partial failure, subtasks, recurrence, switching lists mid-operation, keyboard focus, native text selection and drag reorder. Include a regression test for the fixture and ensure all date tests still execute.

### Status (2026-12-13)

All three steps landed and pass `make browser-test` in headless Chromium. Open: a Firefox run and a phone check (below).

- `ui/selection.js` keeps focus, anchor and the selected ID set apart; `ui/group.js` decides
  which group actions are valid and runs them. Both pure, tested in `test/selection.test.js`.
- `ui/app.js`: Ctrl/Cmd-click toggles, Shift-click takes the visible range, a plain click on a
  row focuses it and clears the selection. A modified click on a checkbox or title selects (never
  completes or edits); a title being edited keeps native Shift-click text selection. Rows are
  keyboard focusable: Up/Down/Home/End move focus across sections, Shift extends, Space toggles,
  Ctrl/Cmd+A selects visible tasks only while a row has focus (inside a title it is the browser's),
  Enter edits the title, Esc clears, Shift+F10 or the menu key opens the menu.
- One menu builder for right-click, long press, the keyboard and the selection bar. Right-click
  inside the selection keeps it; outside, the selection collapses to that row. Several tasks get
  only what fits all: Mark as completed (all open), Mark as not completed (all done), Move to a
  writable list (none read-only; a lone subtask cannot move, one whose parent is selected rides
  along). One task keeps its usual menu, except that a lone subtask no longer offers Move (it used
  to detach it from its parent).
- Touch: "Select tasks" in the list and smart-list menus, and a Select button in the bar on coarse
  pointers. In Select mode taps toggle, the checkbox, title, drag and swipe are inert, and a
  selection bar (count, Select all, Actions, Done) takes the quick-add bar's place. Long press
  gives the same menu.
- Complete and move: one call per task on IDs captured before the first await, in visible order
  (drag order in a list), so moved tasks keep their order; subtasks, recurrence and details move
  with the task (tasks.move copies them). Completing a recurring task writes only its own next
  occurrence. Moving several, or out of a shared list, asks first with the count. No optimistic
  success: rows show busy until each call answers; failures stay selected with a count in the
  message. Switching lists mid-action leaves the new view's selection alone; navigation and search
  clear the selection.
- Marquee: a mouse or pen drag that starts in the empty gutter (the padding beside, between and
  under the rows) selects the rows it crosses top to bottom, after 5px of movement, and scrolls
  when within 36px of the top or bottom edge. Shift/Ctrl/Cmd adds to the selection; Esc mid-drag
  restores it; a plain click in the gutter clears it. Rows, controls, links, titles and headings
  never start one, so drag reorder, checkboxes and editing are untouched; touch is ignored, so
  normal touch scrolling stays.
- Checks: `make check` passed (gofmt, go vet linux and darwin, `go test -race`).
- `make browser-test`: `PASS 33  apps/app/test` in headless Chromium 158 (window 1280x900), run
  through `SOL_BROWSER` pointing at a small local script that passes browsertest's Firefox flags
  to Chromium; no repo change. In a throwaway copy, the two marquee tests were made to fail if
  they skipped, and still passed, so they ran with real layout; a deliberate failing test was
  reported as a failed suite. NOT run in Firefox: Mozilla's download sites are blocked on the
  machine this was written on. Earlier stand-ins: Node 16 of 16, jsdom 16 of 16.
- Not verified on Android hardware or any real touch screen.

Next: run `make browser-test` in Firefox (the repo's default browser) where it is available;
then try Select mode, long press and the selection bar on an
Android phone at 360px wide. Later, if wanted: group flag and group delete (delete would need a
confirm with the count), and Move to a list beyond the first eight in menus.
Sol: pin the sol-tasks commit that carries this; no SDK change needed (still v0.2.0-beta.6).
