// Tests for ui/selection.js and ui/group.js: selection kept apart from focus, ranges in visible
// order, live changes, and group actions that capture their targets, run per task and report
// partial failure. Synthetic tasks only.
import { test, assert } from '../../../ui/kit/testing.js';
import * as S from '../ui/selection.js';
import { validActions, movePlan, runEach, failedIDs, summary, carried } from '../ui/group.js';

const ids = (s) => [...s.ids].sort();
const sel = (...x) => ({ focus: x[0] ?? null, anchor: x[0] ?? null, ids: new Set(x) });

test('the shared date fixture still loads, so every date test runs', async () => {
  const tab = await (await fetch('../testdata/dates.json')).json();
  assert.ok(typeof tab.now === 'string' && tab.cases.length > 40, 'testdata/dates.json is in the suite');
});

test('a plain click focuses and clears; Ctrl/Cmd toggles; focus is not selection', () => {
  const order = ['a', 'b', 'c', 'd'];
  let s = S.click(S.empty(), 'b', order);
  assert.equal(s.focus, 'b'); assert.deepEqual(ids(s), []);
  s = S.click(s, 'c', order, { toggle: true });
  s = S.click(s, 'a', order, { toggle: true });
  assert.deepEqual(ids(s), ['a', 'c']);
  s = S.click(s, 'c', order, { toggle: true });
  assert.deepEqual(ids(s), ['a']);
  assert.equal(s.focus, 'c', 'focus follows the click even when it deselects');
  s = S.click(s, 'd', order);
  assert.deepEqual(ids(s), []);
});

test('Shift selects the visible range from the anchor, in filtered order', () => {
  // The list holds x and y between b and d, but a filter hides them: they never join.
  const order = ['a', 'b', 'd', 'e'];
  let s = S.click(S.empty(), 'b', order);
  s = S.click(s, 'e', order, { shift: true });
  assert.deepEqual(S.ordered(s, order), ['b', 'd', 'e']);
  assert.equal(s.anchor, 'b', 'the anchor stays put');
  s = S.click(s, 'a', order, { shift: true });
  assert.deepEqual(S.ordered(s, order), ['a', 'b'], 'a new Shift range replaces the old one');
  s = S.click(s, 'e', order, { shift: true, toggle: true });
  assert.deepEqual(S.ordered(s, order), ['a', 'b', 'd', 'e'], 'Shift+Ctrl adds the range');
  assert.deepEqual(S.range(order, 'e', 'b'), ['b', 'd', 'e']);
  assert.deepEqual(S.range(order, 'b', 'gone'), []);
});

test('a disappearing anchor falls back to the focus, then to the clicked row', () => {
  let s = S.click(S.empty(), 'b', ['a', 'b', 'c', 'd']);
  s = S.click(s, 'c', ['a', 'b', 'c', 'd'], { toggle: true }); // anchor c, focus c
  const order = ['a', 'b', 'd']; // c was completed elsewhere
  s = S.prune(s, order);
  assert.equal(s.anchor, null); assert.equal(s.focus, null); assert.deepEqual(ids(s), []);
  s = S.click(s, 'd', order, { shift: true });
  assert.deepEqual(ids(s), ['d'], 'with no anchor or focus, Shift selects just the row');
  assert.equal(s.anchor, 'd');
  // Focus still visible, anchor gone: the range runs from the focus.
  const t = S.click({ focus: 'a', anchor: 'zz', ids: new Set() }, 'd', order, { shift: true });
  assert.deepEqual(S.ordered(t, order), ['a', 'b', 'd']);
});

test('live changes drop hidden IDs and keep the rest', () => {
  const s = S.prune(sel('a', 'b', 'c'), ['c', 'a', 'z']);
  assert.deepEqual(ids(s), ['a', 'c']);
  assert.deepEqual(S.ordered(s, ['c', 'a', 'z']), ['c', 'a'], 'ordered follows the new visible order');
});

test('keyboard: arrows move focus only, Shift+arrows extend, Space toggles, select all is visible only', () => {
  const order = ['a', 'b', 'c', 'd'];
  let s = S.step(S.empty(), order, 1);
  assert.equal(s.focus, 'a', 'Down with nothing focused starts at the top');
  s = S.toggleFocus(s, order);
  s = S.step(s, order, 1);
  assert.equal(s.focus, 'b'); assert.deepEqual(ids(s), ['a'], 'a plain arrow keeps the selection');
  s = S.step(s, order, 1, { shift: true });
  s = S.step(s, order, 1, { shift: true });
  assert.deepEqual(S.ordered(s, order), ['b', 'c', 'd']);
  s = S.step(s, order, -1, { shift: true });
  assert.deepEqual(S.ordered(s, order), ['b', 'c'], 'Shift+Up shrinks the range back toward the anchor');
  s = S.step(s, order, 'home', { shift: true });
  assert.deepEqual(S.ordered(s, order), ['a', 'b']);
  assert.equal(S.step(s, order, -1).focus, 'a', 'stops at the top');
  assert.equal(S.step(s, order, 'end').focus, 'd');
  s = S.all(s, ['b', 'c']);
  assert.deepEqual(ids(s), ['b', 'c']);
  s = S.clear(s);
  assert.deepEqual(ids(s), []); assert.equal(s.focus, 'b');
  assert.deepEqual(S.step(S.empty(), [], 1), S.empty());
});

test('marquee adds crossed rows to the base selection', () => {
  const order = ['a', 'b', 'c', 'd'];
  assert.deepEqual(ids(S.sweep(S.empty(), ['b', 'c', 'gone'], order)), ['b', 'c']);
  assert.deepEqual(ids(S.sweep(sel('a'), ['c'], order)), ['a', 'c']);
});

test('a menu inside the selection keeps it; outside, only the clicked task', () => {
  const order = ['a', 'b', 'c'];
  const s = sel('a', 'c');
  const inside = S.targetFor(s, 'c', order);
  assert.deepEqual(inside.ids, ['a', 'c']); assert.deepEqual(ids(inside.state), ['a', 'c']);
  const outside = S.targetFor(s, 'b', order);
  assert.deepEqual(outside.ids, ['b']); assert.deepEqual(ids(outside.state), []); assert.equal(outside.state.focus, 'b');
  assert.deepEqual(ids(S.keepOnly(sel('a', 'b', 'c'), ['c', 'gone'], order)), ['c']);
});

const lists = [
  { id: 'home', name: 'Home', mode: 'owner' },
  { id: 'work', name: 'Work', mode: 'owner', shared: true },
  { id: 'theirs', name: 'Theirs', mode: 'read' },
  { id: 'ours', name: 'Ours', mode: 'write' },
];
const task = (id, list, extra = {}) => ({ id, list, done: false, parent: '', repeat: '', ...extra });

test('only operations valid for the whole selection are offered', () => {
  const a = task('a', 'home'), b = task('b', 'work'), done = task('d', 'home', { done: true });
  let v = validActions([a, b], lists);
  assert.ok(v.complete); assert.ok(!v.reopen);
  assert.deepEqual(v.moveTo.map((l) => l.id), ['home', 'work', 'ours'], 'smart lists mix lists; read-only lists are no target');
  v = validActions([a, done], lists);
  assert.ok(!v.complete && !v.reopen, 'mixed done and open: neither');
  assert.ok(validActions([done], lists).reopen);
  v = validActions([a, task('r', 'theirs')], lists);
  assert.deepEqual(v, { complete: false, reopen: false, moveTo: [] }, 'one read-only task blocks every write');
  v = validActions([task('x', 'home'), task('y', 'home')], lists);
  assert.deepEqual(v.moveTo.map((l) => l.id), ['work', 'ours'], 'the list they all sit in is no target');
  assert.deepEqual(validActions([], lists), { complete: false, reopen: false, moveTo: [] });
});

test('subtasks: a lone subtask cannot move; one whose parent is selected rides along', () => {
  const p = task('p', 'home', { subtasks: 1 }), s1 = task('s1', 'home', { parent: 'p' });
  assert.deepEqual(validActions([s1], lists).moveTo, [], 'moving it alone would pull it out of its task');
  assert.ok(validActions([s1], lists).complete, 'completing a subtask is fine');
  assert.deepEqual(validActions([p, s1], lists).moveTo.map((l) => l.id), ['work', 'ours']);
  assert.deepEqual([...carried([p, s1])], ['s1']);
  const plan = movePlan([p, s1, task('q', 'work')], 'work');
  assert.deepEqual(plan, { calls: ['p'], skipped: ['q'], riders: { p: ['s1'] } });
});

test('recurring tasks stay per occurrence: each gets its own complete call', async () => {
  const seen = [];
  const r1 = task('r1', 'home', { repeat: 'weekly' }), r2 = task('r2', 'home', { repeat: 'daily' });
  assert.ok(validActions([r1, r2], lists).complete);
  const res = await runEach([r1.id, r2.id], async (id) => { seen.push(id); });
  assert.deepEqual(seen, ['r1', 'r2']); assert.deepEqual(res.ok, ['r1', 'r2']);
});

test('the runner captures IDs before the first await, runs in order and reports partial failure', async () => {
  const target = ['a', 'b', 'c', 'd'];
  const seen = [];
  let inFlight = 0, most = 0;
  const p = runEach(target, async (id) => {
    inFlight++; most = Math.max(most, inFlight);
    await new Promise((r) => setTimeout(r, 1));
    inFlight--;
    seen.push(id);
    if (id === 'b' || id === 'd') throw new Error('no such task ' + id);
  });
  target.length = 0; target.push('zzz'); // the selection changes while the calls run
  const res = await p;
  assert.deepEqual(seen, ['a', 'b', 'c', 'd']);
  assert.equal(most, 1, 'one call at a time');
  assert.deepEqual(res.ok, ['a', 'c']);
  assert.deepEqual(res.failed.map((f) => f.id), ['b', 'd']);
  assert.deepEqual(failedIDs(res, { b: ['b1'] }), ['b', 'b1', 'd'], 'subtasks of a failed move stay selected too');
  const msg = summary('Completed', 4, res);
  assert.equal(msg.kind, 'error');
  assert.equal(msg.text, 'Completed 2 of 4 tasks. 2 couldn’t be completed (no such task b) and are still selected.');
  assert.deepEqual(summary('Moved', 1, { ok: ['a'], failed: [] }, ' to Work'), { kind: 'info', text: 'Moved 1 task to Work' });
  const thrown = await runEach(['x'], () => { throw undefined; }); // eslint-disable-line no-throw-literal
  assert.equal(thrown.failed.length, 1, 'a bare throw still counts as a failure');
});
