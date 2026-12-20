# TASKS.md

Open work for this repo. Canonical with AGENTS.md: read both first. Work on the default branch,
keep this list current in the same commit as the work, and delete a task when it is done.
Report on finishing: final SHA, checks run with counts, remaining risks, manual phone steps,
and anything Sol (Codex) must pin or provide.

## Retained history recovery

Export RecoveryField for Sol's local manager preview and checkpoint.
Only private collections may opt in. No grant replay or permission change.
Pin with the companion Sol change. Existing clients read ordinary map ops.
Physical cross-device recovery remains unverified.

## Quick add and invalid times

Both parsers turned “call at 9:75” into a 09:00 reminder and left “:75” in
the title. They now leave malformed times in the title. Six shared fixtures
cover invalid minutes, partial times, seconds and mismatched AM/PM. The Today
zone fix is already in source. No new sync regression was reproduced.

Pin the UI and Go changes together. No SDK or data change. On Android, check
that “call at 9:75” stays unscheduled in a normal list and “call at 9:15”
shows the same time after sync. The two-device checks below remain open.

## Beta 9: Today task landing on tomorrow (fixed in source)

**Cause:** `ui/app.js` `adopt()` took "today" from the host's snapshot (`snap.today`, Go `a.now()` in
`time.Local`, actions.go:199) while labels (`formatDay`, `new Date()`) used the browser's local clock. On the
phone the host zone is UTC, so at 8:43 p.m. Dec 13 local the host said Dec 14: quick add in Today saved
`due = state.today` (Dec 14, app.js quickAdd), Today listed `due <= Dec 14`, and the label code forced
every non-overdue Today group to the heading "Today" whenever there were two groups. Laptop (local zone
right) showed Dec 14 as Tomorrow. Fix: `state.today = ymd(new Date())`, refreshed when the local day
changes; headings only forced to "Today" for the group dated today.
**Duplicates:** no code path draws one task ID twice (groups are keyed by date, each task is in one
group), so the report was two stored tasks (one dated Dec 13, one Dec 14), or the one new task plus an
earlier Today task; not verified on the device. Nothing deleted or rewritten; existing tasks render by their
own saved dates.
Go side: `NextDue` and `tasks.today` use `Loc` (time.Local under Sol). Bundled Tasks runs inside the Sol
node, and Sol `154048f` (local, unpushed) starts the Android node with `TZ` = the phone's zone and embeds
tzdata, so the host and the UI agree. `TestTodayFollowsHostZone` now also checks a daily task completed
at 20:43 Dec 13 LA (04:43 UTC Dec 14) comes back Dec 14, and `tasks.today` says Dec 13 (commit with this
note; `make check` green). Next (APV, phone, after 8 p.m. local): quick add in Today stays under Today;
complete a daily task and the next one is tomorrow; laptop agrees.

## Beta 8: phone list launcher (local)

The open-list header uses the shared Sol switcher when the sidebar is hidden. New 320 and
360 px assertions passed in Chromium (37/37) and Firefox. The clean Firefox baseline already
reports an intermittent fixture load and CSP warning. Native Android Back and launch remain
unverified. Not pushed or pinned.

## Tasks · quiet UI: phone check pending

**Physical Android beta 8 (APV):** multi-select, Actions, Mark as completed worked but was hard to find.
Done locally: the selection bar now shows a direct "Complete" button when every selected task is open
and writable (Actions keeps the rest); test at 320px in test/today.test.js. Phone check pending.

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

All three steps landed and pass `make browser-test` in headless Chromium. Firefox now passes. Physical Android checks remain open.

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

Next: try Select mode, long press and the selection bar on an
Android phone at 360px wide. Later, if wanted: group flag and group delete (delete would need a
confirm with the count).
Sol: pin the sol-tasks commit that carries this; no SDK change needed (still v0.2.0-beta.6).

Sol v0.3.0 db3a095 includes 80ceb5f. Local browser suite passed. Bundled updates dispatch from main to Sol. Workflow lint passed. Hosted dispatch awaits SOL_DISPATCH_TOKEN. No separate app tag.

## Signed Latest bundle checks

Owner pushes to main that touch imported Go sources, module metadata, app.json or ui/ must pass make check before notifying Sol. Manual runs only test the app. Local make check and actionlint passed. Add SOL_DISPATCH_TOKEN to this repo’s protected bundle-dispatch environment secrets (main branch only) for live bundle-changed dispatch (apv022 identity, Contents write on apv022/sol only). Verify the next product push updates Sol’s pin.

- Move menus no longer truncate destinations at eight. The scrollable menu fits 320px, retains read-only filtering, and sends the selected destination through the existing action. make check and 42 Firefox checks passed; physical touch remains unverified.

- The phone selection toolbar wraps rather than clipping its count or actions. Go checks and 43 Firefox checks passed, including a 320×340 viewport with doubled toolbar text and 44px touch targets. Real Android font scaling and touch remain unverified.

## Move after reconnect

The UI now sends the original list ID as optional `from` on cross-list moves. After syncing,
`tasks.move` rejects a stale source before writing. Older callers can omit it. This covers
a move already visible at reconnect. The separate offline case is covered below.

- 21 Go tests and 44 checks each in Firefox and Chromium passed. In local `tasks-dev`, Bob
  quick-added, completed and selected a task, then moved it to the twelfth writable target.
  A read-only share was absent. Alice saw it live in Completed with its new list.
- With Bob's browser offline at confirmation, a second session moved one of two tasks.
  After reconnect, the first stayed in its new list and the other moved as requested.
- Sol should pin this revision with its UI and handler together. No SDK change.
  On Android, try the same move with large text, scroll to the later target, and confirm
  the paired client sees the completed task. Physical touch and Android remain unverified.

## Offline move and completion on two owner devices

When one owner device moves a task between owned lists while another completes it offline,
the destination records a fingerprint of the source and its observed completion. After both
feeds arrive, a different completion on the tombstoned original prompts the owner to retry
or keep the moved state. Retry retains the original completion time. A recurring task's next
occurrence stays where the completing device created it. Resolution never schedules it again.
The prompt needs both lists and a move made with this revision. Concurrent moves to two
destinations and chains of moves before sync are outside this check.

- 22 Go tests, including isolated memsol writes replayed in both orders, a read-only peer,
  stale decisions and Keep open. 46 checks each in Chromium and Firefox.
- A local two-session Chromium harness used the app handler and memsol bridge, publishing
  buffered writes and reopening both apps. Work showed open on one, Home completed on the
  other. Both showed the conflict on reconnect. Retry at 320px restored heading focus and
  both showed one completed task in Work. The harness also passed under the race detector.
- Physical gate after the normal Sol pin update: disconnect two owner devices, move a task
  on one and complete it on the other. Reconnect, retry on Android at large text, verify one
  completed task at the destination on both and check keyboard focus and read-only limits.
  Native transport and touch are unverified. Bundle the UI and handler together via existing CI.
