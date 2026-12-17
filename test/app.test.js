// The real Tasks UI (ui/app.js) in this page, on synthetic data through test/fake-sol.js: picking
// with clicks, keys, menus, Select mode and the marquee, and group complete and move, driven by
// synthetic events with the actions it calls recorded. Nothing here is a real person's data.
import { test, assert } from '../../../ui/kit/testing.js';
import { fake } from './fake-sol.js';

const L = (id, name, mode, extra = {}) => ({ id, name, color: 'blue', icon: 'list', mode, count: 0, shared: false, members: [], ...extra });
const lists = [L('home', 'Home', 'owner'), L('work', 'Work', 'owner', { shared: true }), L('theirs', 'Theirs', 'read')];
let order = 0;
const T = (id, list, title, extra = {}) => ({
  id, list, list_name: lists.find((l) => l.id === list).name, list_color: 'blue', title, notes: '', due: '', time: '', repeat: '', flag: false,
  done: false, done_at: 0, parent: '', order: ++order * 1024, subtasks: 0, subtasks_done: 0, overdue: false, ...extra,
});
const fresh = () => [
  T('a', 'home', 'Alpha', { due: '2026-11-17' }),
  T('b', 'home', 'Bravo (weekly)', { repeat: 'weekly', due: '2026-11-18', subtasks: 1 }),
  T('b1', 'home', 'Bravo step', { parent: 'b' }),
  T('c', 'home', 'Charlie'),
  T('d', 'home', 'Delta (done)', { done: true, done_at: 1 }),
  T('e', 'home', 'Echo', { due: '2026-11-18' }),
  T('w1', 'work', 'Work one'),
  T('r1', 'theirs', 'Theirs one', { due: '2026-11-18' }),
];
let tasks = fresh(), rev = 1;
fake.snapshot = () => ({ rev, today: '2026-11-18', lists: lists.map((l) => ({ ...l, count: tasks.filter((t) => t.list === l.id && !t.done).length })), tasks: tasks.map((t) => ({ ...t })) });
fake.answer = () => ({});

// The page: the app's own markup, then the app itself (which reads its first snapshot).
localStorage.removeItem('tasks-cache');
localStorage.removeItem('tasks-showdone');
history.replaceState(null, '', '#/list/home');
const page = new DOMParser().parseFromString(await (await fetch('../ui/index.html')).text(), 'text/html');
document.body.prepend(document.importNode(page.getElementById('app'), true));
await import('../ui/app.js');

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s);
const row = (id) => $(`.task[data-id="${id}"]`);
const picked = () => [...document.querySelectorAll('#items .task.sel')].map((r) => r.dataset.id);
const visible = () => [...document.querySelectorAll('#items .task')].map((r) => r.dataset.id);
const calls = (name) => fake.calls.filter(([n]) => n === name).map(([, a]) => a);
const menu = () => [...document.querySelectorAll('.menu [role="menuitem"]')];
const labels = () => menu().map((b) => b.textContent.trim());
const pickItem = (label) => { const b = menu().find((x) => x.textContent.trim() === label); assert.ok(b, `menu has "${label}": ${labels()}`); b.click(); };
const closeMenu = () => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

function mouse(el, type, opts = {}) {
  const r = el.getBoundingClientRect();
  const ev = new MouseEvent(type, { clientX: r.left + 4, clientY: r.top + 4, button: 0, detail: 1, bubbles: true, cancelable: true, composed: true, ...opts });
  el.dispatchEvent(ev);
  return ev;
}
/** A click as a browser sends it: mousedown, focus when not prevented, then click. */
function click(el, opts = {}) {
  const down = mouse(el, 'mousedown', opts);
  if (!down.defaultPrevented) el.closest('input, button, [tabindex]')?.focus();
  return mouse(el, 'click', opts);
}
const meta = (id) => row(id).querySelector('.tbody');
function key(el, k, opts = {}) {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts });
  el.dispatchEvent(ev);
  return ev;
}
/** A change pushed from another device: a new snapshot and the event that announces it. */
async function remote(change) {
  change();
  rev++;
  for (const l of fake.listeners) l({ type: 'feed' });
  await tick(150);
}
async function reset() {
  closeMenu();
  document.querySelectorAll('sol-dialog').forEach((d) => d.remove());
  tasks = fresh(); rev++; fake.answer = () => ({});
  $('[data-act="list"][data-id="home"]').click();
  await tick(30);
  for (const l of fake.listeners) l({ type: 'feed' });
  await tick(150);
  key(document.body, 'Escape');
  fake.calls.length = 0;
}

test('the list shows what the tests expect', async () => {
  await reset();
  assert.deepEqual(visible(), ['a', 'b', 'b1', 'c', 'e'], 'Delta is done and hidden');
});

test('Ctrl/Cmd toggles, Shift takes the visible range, a plain click clears', async () => {
  await reset();
  click(meta('a'));
  assert.deepEqual(picked(), [], 'a plain click focuses, it does not select');
  click(meta('c'), { ctrlKey: true });
  click(meta('a'), { metaKey: true });
  assert.deepEqual(picked(), ['a', 'c']);
  click(meta('e'), { shiftKey: true });
  assert.deepEqual(picked(), ['a', 'b', 'b1', 'c', 'e'], 'range from the anchor (a), skipping the hidden done task');
  click(meta('b'), { shiftKey: true });
  assert.deepEqual(picked(), ['a', 'b']);
  click(meta('c'));
  assert.deepEqual(picked(), []);
  assert.equal(document.activeElement, row('c'), 'the clicked row has the keyboard focus');
  assert.equal(calls('tasks.complete').length, 0);
});

test('a modified click on a checkbox or title selects; it never completes or edits', async () => {
  await reset();
  const down = mouse(row('b').querySelector('.ttl'), 'mousedown', { ctrlKey: true });
  assert.ok(down.defaultPrevented, 'no caret, no native text selection, no drag');
  mouse(row('b').querySelector('.ttl'), 'click', { ctrlKey: true });
  click(row('c').querySelector('.check'), { metaKey: true });
  assert.deepEqual(picked(), ['b', 'c']);
  assert.equal(calls('tasks.complete').length, 0);
  // A title being edited keeps native Shift-click text selection.
  const t = row('e').querySelector('.ttl');
  t.focus();
  assert.ok(!mouse(t, 'mousedown', { shiftKey: true }).defaultPrevented);
  // A plain press on a row is left alone, so drag to reorder still starts.
  assert.ok(!mouse(meta('a'), 'mousedown').defaultPrevented);
  assert.equal(row('a').getAttribute('draggable'), 'true');
});

test('keys: arrows move focus, Shift extends, Space toggles, Ctrl+A only with list focus, Esc clears', async () => {
  await reset();
  click(meta('a'));
  key(row('a'), 'ArrowDown');
  assert.equal(document.activeElement, row('b'));
  assert.deepEqual(picked(), []);
  key(row('b'), 'ArrowDown', { shiftKey: true });
  key(document.activeElement, 'ArrowDown', { shiftKey: true });
  assert.deepEqual(picked(), ['b', 'b1', 'c']);
  key(document.activeElement, 'ArrowUp');
  key(document.activeElement, ' ');
  assert.deepEqual(picked(), ['b', 'c'], 'Space deselects the focused row');
  // Inside a title Ctrl+A is the browser's (select the text), not ours.
  const t = row('a').querySelector('.ttl');
  t.focus();
  assert.ok(!key(t, 'a', { ctrlKey: true }).defaultPrevented);
  assert.deepEqual(picked(), ['b', 'c']);
  row('a').focus();
  assert.ok(key(row('a'), 'a', { ctrlKey: true }).defaultPrevented);
  assert.deepEqual(picked(), ['a', 'b', 'b1', 'c', 'e'], 'visible tasks only');
  key(row('a'), 'Escape');
  assert.deepEqual(picked(), []);
});

test('right-click inside a selection keeps it; outside it targets only that row', async () => {
  await reset();
  click(meta('a'), { ctrlKey: true });
  click(meta('c'), { ctrlKey: true });
  mouse(meta('c'), 'contextmenu');
  assert.equal(labels()[0], '2 tasks selected');
  assert.ok(labels().includes('Mark as completed') && labels().includes('Move to Work'));
  assert.ok(!labels().includes('Move to Theirs'), 'read-only list is no target');
  closeMenu();
  assert.deepEqual(picked(), ['a', 'c']);
  mouse(meta('e'), 'contextmenu');
  assert.equal(labels()[0], 'Details', 'the single-task menu');
  assert.deepEqual(picked(), [], 'the selection collapsed to the clicked row');
  closeMenu();
  // The keyboard menu key opens the same menu as right-click.
  click(meta('a'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  key(row('c'), 'F10', { shiftKey: true });
  assert.equal(labels()[0], '2 tasks selected');
  closeMenu();
});

test('a lone subtask cannot move, a subtask with its task rides along', async () => {
  await reset();
  click(meta('a'), { ctrlKey: true }); click(meta('b1'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  assert.ok(!labels().some((l) => l.startsWith('Move to')), labels().join());
  assert.ok(labels().includes('Mark as completed'));
  closeMenu();
});

test('group complete: one call per task, captured up front; failures stay selected', async () => {
  await reset();
  fake.answer = (name, args) => {
    if (name !== 'tasks.complete') return {};
    if (args.id === 'c') throw new Error('this list is shared with you read-only');
    const t = tasks.find((x) => x.id === args.id);
    t.done = true; t.done_at = 2; rev++;
    if (t.repeat) { tasks.push(T('b-next', 'home', t.title, { repeat: t.repeat, due: '2026-11-25' })); return { next: { due: '2026-11-25' } }; }
    return {};
  };
  click(meta('a'), { ctrlKey: true }); click(meta('b'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  mouse(meta('b'), 'contextmenu');
  pickItem('Mark as completed');
  await tick(100);
  assert.deepEqual(calls('tasks.complete').map((a) => [a.id, a.done]), [['a', true], ['b', true], ['c', true]], 'only the selected; the recurring task alone, not its series or subtask');
  assert.deepEqual(picked(), ['c'], 'the failure is still selected');
  assert.ok(visible().includes('b-next'), 'the next occurrence came from the action, not from the UI');
  assert.ok(!picked().includes('b-next'));
  const msg = [...document.querySelectorAll('sol-toast .toast')].pop()?.textContent || '';
  assert.ok(msg.startsWith('Completed 2 of 3 tasks. 1 couldn’t be completed'), msg);
});

test('switching lists while a group action runs leaves the new list alone', async () => {
  await reset();
  let release;
  fake.answer = (name) => (name === 'tasks.complete' ? new Promise((r) => { release = r; }) : {});
  click(meta('a'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  pickItem('Mark as completed');
  await tick(10);
  assert.equal(row('a').getAttribute('aria-busy'), 'true');
  $('[data-act="list"][data-id="work"]').click();
  await tick(10);
  assert.deepEqual(visible(), ['w1']);
  click(meta('w1'), { ctrlKey: true });
  release({}); await tick(10); release({}); await tick(100);
  assert.deepEqual(calls('tasks.complete').map((a) => a.id), ['a', 'c'], 'the captured IDs, nothing from the new list');
  assert.deepEqual(picked(), ['w1'], 'the new list keeps its own selection');
});

test('live changes: a task that disappears leaves the selection, and so does the anchor', async () => {
  await reset();
  click(meta('b'));
  click(meta('c'), { ctrlKey: true });
  await remote(() => { tasks = tasks.filter((t) => t.id !== 'c'); });
  assert.deepEqual(picked(), []);
  click(meta('e'), { shiftKey: true });
  assert.deepEqual(picked(), ['e'], 'the anchor (c) is gone and so is the focus: just the row');
  await remote(() => { tasks.find((t) => t.id === 'e').title = 'Echo renamed'; });
  assert.deepEqual(picked(), ['e'], 'an edit elsewhere keeps the selection');
});

test('move asks with the count, then moves in visible order with subtasks', async () => {
  await reset();
  click(meta('a'), { ctrlKey: true }); click(meta('b'), { ctrlKey: true }); click(meta('b1'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  pickItem('Move to Work');
  await tick(10);
  const dlg = $('sol-dialog');
  assert.ok(dlg && dlg.getAttribute('heading') === 'Move 2 tasks to “Work”?', dlg?.getAttribute('heading'));
  assert.ok(dlg.textContent.includes('subtasks go with them'));
  dlg.querySelector('[data-yes]').click();
  await tick(100);
  assert.deepEqual(calls('tasks.move'), [{ id: 'a', from: 'home', list: 'work' }, { id: 'b', from: 'home', list: 'work' }], 'no call for the subtask; it moves with Bravo');
});

test('a live move during confirmation cannot redirect the pending move', async () => {
  await reset();
  click(meta('a'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  pickItem('Move to Work');
  await tick(10);
  await remote(() => { tasks.find((t) => t.id === 'a').list = 'work'; });
  assert.ok(!row('a'), 'feed change reached the list');
  fake.answer = (name, args) => {
    if (name === 'tasks.move' && args.id === 'a') throw new Error('This task changed lists.');
    return {};
  };
  $('sol-dialog [data-yes]').click();
  await tick(100);
  assert.deepEqual(calls('tasks.move'), [
    { id: 'a', from: 'home', list: 'work' },
    { id: 'c', from: 'home', list: 'work' },
  ]);
  const msg = [...document.querySelectorAll('sol-toast .toast')].pop()?.textContent || '';
  assert.ok(msg.includes('Moved 1 of 2 tasks') && msg.includes('changed lists') && !msg.includes('still selected'), msg);
  assert.deepEqual(picked(), [], 'neither the departed task nor the successful one stays selected');
});

test('a cancelled move calls nothing', async () => {
  await reset();
  click(meta('a'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  pickItem('Move to Work');
  await tick(10);
  $('sol-dialog [data-no]').click();
  await tick(50);
  assert.deepEqual(calls('tasks.move'), []);
  assert.deepEqual(picked(), ['a', 'c']);
});

test('smart lists: Shift ranges follow the sections on screen, read-only tasks block writes', async () => {
  await reset();
  $('[data-act="smart"][data-id="today"]').click();
  await tick(10);
  assert.deepEqual(visible(), ['a', 'b', 'e', 'r1'], 'Overdue, then Today');
  click(meta('a'));
  click(meta('e'), { shiftKey: true });
  assert.deepEqual(picked(), ['a', 'b', 'e'], 'across the section break');
  click(meta('r1'), { ctrlKey: true });
  mouse(meta('r1'), 'contextmenu');
  assert.ok(labels().includes('No action fits all of these'), labels().join());
  closeMenu();
  $('[data-act="list"][data-id="home"]').click();
  await tick(10);
  assert.deepEqual(picked(), [], 'navigating clears the selection');
});

test('touch Select mode: taps toggle, controls are inert, the bar has the same actions', async () => {
  await reset();
  $('[data-act="list-menu"]').click();
  pickItem('Select tasks');
  await tick(10);
  assert.ok($('#items').classList.contains('selecting'));
  assert.ok(!$('#selbar').hidden && $('#quick').hidden, 'the selection bar takes the quick-add bar’s place');
  click(row('a').querySelector('.check'));
  click(meta('c'));
  assert.deepEqual(picked(), ['a', 'c']);
  assert.equal(calls('tasks.complete').length, 0, 'a tap on the checkbox selected instead');
  assert.equal(row('a').getAttribute('draggable'), 'false');
  assert.equal(row('a').querySelector('.swipe-actions'), null, 'no swipe actions while selecting');
  assert.ok($('#selbar').textContent.includes('2 tasks selected'));
  $('#selbar [data-act="sel-menu"]').click();
  assert.equal(labels()[0], '2 tasks selected');
  closeMenu();
  $('#selbar [data-act="sel-all"]').click();
  assert.deepEqual(picked(), ['a', 'b', 'b1', 'c', 'e']);
  const bar = $('#selbar');
  assert.ok(bar.scrollWidth <= bar.clientWidth + 1, 'the bar does not overflow');
  $('#selbar [data-act="sel-clear"]').click();
  await tick(10);
  assert.ok(!$('#items').classList.contains('selecting'));
  assert.deepEqual(picked(), []);
  assert.ok(!$('#quick').hidden);
});

test('marquee from the gutter selects the rows it crosses and leaves rows alone', async () => {
  await reset();
  const sc = $('#scroll'), first = row('a').getBoundingClientRect(), third = row('b1').getBoundingClientRect();
  if (!first.height) { assert.ok(true); return; } // no layout engine (a DOM stand-in): nothing to measure
  const box = sc.getBoundingClientRect();
  const x = Math.max(box.left + 2, first.left - 8); // the padding beside the rows
  const pe = (type, y, extra = {}) => sc.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true, ...extra }));
  assert.equal(document.elementFromPoint(x, first.top + 4)?.closest('.task'), null, 'the press lands in the gutter');
  pe('pointerdown', first.top + 4);
  pe('pointermove', first.top + 6);
  assert.deepEqual(picked(), [], 'under the threshold nothing happens');
  pe('pointermove', third.top + 4);
  assert.deepEqual(picked(), ['a', 'b', 'b1']);
  assert.ok($('.marquee'));
  pe('pointerup', third.top + 4);
  assert.equal($('.marquee'), null);
  assert.deepEqual(picked(), ['a', 'b', 'b1']);
  // A press on a row never starts one (that is reorder's), nor does touch.
  const t = row('c').getBoundingClientRect();
  row('c').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 8, pointerType: 'mouse', button: 0, clientX: t.left + 40, clientY: t.top + 4, bubbles: true }));
  dispatchEvent(new PointerEvent('pointermove', { pointerId: 8, pointerType: 'mouse', clientX: t.left + 40, clientY: t.top + 60, bubbles: true }));
  assert.equal($('.marquee'), null);
  dispatchEvent(new PointerEvent('pointerup', { pointerId: 8, pointerType: 'mouse', bubbles: true }));
  pe('pointerdown', first.top + 4, { pointerType: 'touch', pointerId: 9 });
  pe('pointermove', third.top + 4, { pointerType: 'touch', pointerId: 9 });
  assert.equal($('.marquee'), null, 'touch scrolls');
  pe('pointerup', third.top + 4, { pointerType: 'touch', pointerId: 9 });
  // A plain click in the gutter clears; Escape mid-drag puts the old selection back.
  pe('pointerdown', first.top + 4); pe('pointermove', third.top + 4);
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.deepEqual(picked(), ['a', 'b', 'b1']);
  pe('pointerdown', first.top + 4); pe('pointerup', first.top + 4);
  assert.deepEqual(picked(), []);
});

test('marquee scrolls near the bottom edge and keeps selecting', async () => {
  await reset();
  await remote(() => { for (let i = 0; i < 40; i++) tasks.push(T('m' + i, 'home', 'Many ' + i)); });
  const sc = $('#scroll'), first = row('a').getBoundingClientRect();
  if (!first.height || sc.scrollHeight <= sc.clientHeight) { assert.ok(true); return; } // nothing to scroll here
  sc.scrollTop = 0;
  const box = sc.getBoundingClientRect(), x = Math.max(box.left + 2, first.left - 8);
  const pe = (type, y) => sc.dispatchEvent(new PointerEvent(type, { pointerId: 5, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  pe('pointerdown', first.top + 4);
  pe('pointermove', box.bottom - 4);
  await tick(400);
  assert.ok(sc.scrollTop > 0, 'it scrolled');
  const n = picked().length;
  assert.ok(n > 5, `rows below the first screen joined (${n})`);
  pe('pointerup', box.bottom - 4);
  await tick(50);
  const top = sc.scrollTop;
  await tick(100);
  assert.equal(sc.scrollTop, top, 'scrolling stops when the drag ends');
});

test('reorder by drag still works in a list', async () => {
  await reset();
  const dt = new DataTransfer();
  const start = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt });
  row('a').dispatchEvent(start);
  assert.ok(!start.defaultPrevented);
  const r = row('c').getBoundingClientRect();
  row('c').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: r.bottom - 1 }));
  row('a')?.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
  await tick(50);
  assert.equal(calls('tasks.move').length, 1);
  assert.equal(calls('tasks.move')[0].id, 'a');
});

test('offline completion offers a guarded retry, keeps focus and excludes read-only tasks', async () => {
  await reset();
  const retry = () => $('#conflicts [data-act="retry-completion"]');
  await remote(() => {
    tasks.find((t) => t.id === 'a').completion_conflict = 'version';
    tasks.find((t) => t.id === 'r1').completion_conflict = 'unwritable';
  });
  assert.equal(document.querySelectorAll('.completion-conflict').length, 1);
  assert.ok($('#conflicts').textContent.includes('Alpha'));
  click(row('a').querySelector('.check'));
  assert.equal(document.activeElement, retry());
  assert.deepEqual(calls('tasks.complete'), []);
  fake.answer = () => { throw new Error('offline'); };
  retry().click();
  await tick(50);
  assert.equal(document.activeElement, retry());
  await remote(() => {});
  assert.equal(document.activeElement, retry());
  fake.answer = () => {
    const t = tasks.find((t) => t.id === 'a');
    t.done = true;
    delete t.completion_conflict;
    rev++;
    return {};
  };
  retry().click();
  await tick(80);
  assert.deepEqual(calls('tasks.complete'), Array(2).fill({ id: 'a', done: true, resolve: 'version' }));
  assert.ok($('#conflicts').hidden);
  assert.equal(document.activeElement, $('#title'));
});

test('keeping the moved task open returns focus to its row', async () => {
  await reset();
  await remote(() => { tasks.find((t) => t.id === 'a').completion_conflict = 'pending'; });
  click(meta('a'), { ctrlKey: true }); click(meta('c'), { ctrlKey: true });
  mouse(meta('a'), 'contextmenu');
  assert.ok(!labels().includes('Mark as completed') && !labels().includes('Move to Work'));
  closeMenu();
  fake.answer = () => {
    delete tasks.find((t) => t.id === 'a').completion_conflict;
    rev++;
    return {};
  };
  click($('#conflicts [data-act="keep-completion"]'));
  await tick(80);
  assert.deepEqual(calls('tasks.complete'), [{ id: 'a', done: false, resolve: 'pending' }]);
  assert.equal(document.activeElement, row('a'));
  assert.deepEqual(picked(), ['a', 'c']);
});
