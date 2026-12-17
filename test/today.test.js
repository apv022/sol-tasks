// Today on a phone whose host answers in another zone: at 20:43 local on Dec 13 the host (UTC)
// already says Dec 14. The page's own local calendar decides Today, labels and overdue; a task
// added for Today keeps its local date, shows once, and goes overdue at local midnight without
// its saved date changing. Also: the selection bar's direct Complete button at 320px.
import { test, assert } from '../../../ui/kit/testing.js';

const tick = (ms) => new Promise((r) => setTimeout(r, ms));
async function frame(width, setup) {
  const f = document.createElement('iframe');
  Object.assign(f.style, { width: width + 'px', height: '700px', border: '0', position: 'absolute', left: '0', top: '0', visibility: 'hidden' });
  f.src = 'today-frame.html';
  document.body.append(f);
  for (let i = 0; i < 100 && !f.contentWindow.frameReady; i++) await tick(50);
  const w = f.contentWindow;
  assert.ok(w.frameReady, 'frame loaded');
  return { w, d: f.contentDocument, done: () => f.remove() };
}
const rows = (d) => [...d.querySelectorAll('#items .task')].map((r) => r.dataset.id);
const heads = (d) => [...d.querySelectorAll('#items h2, #items .group-title, #items .sec')].map((h) => h.textContent.trim());
const dueText = (d, id) => d.querySelector(`#items .task[data-id="${id}"]`)?.textContent || '';

async function addToday(w, d, text) {
  const q = d.getElementById('quick-in');
  q.value = text;
  d.getElementById('quick').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await tick(200);
}

test('Today at 20:43 local with the host already on the next day: a new Today task is dated the local day, shown once', async () => {
  const { w, d, done } = await frame(360);
  w.tasks.push(w.T('old', 'Old', { due: '2026-12-13' }), w.T('laptop', 'Laptop tomorrow', { due: '2026-12-14' }));
  w.rev++;
  w.fake.listeners[0]({ type: 'feed' });
  await tick(300);
  await addToday(w, d, 'Buy milk');
  const add = w.fake.calls.filter(([n]) => n === 'tasks.add').map(([, a]) => a);
  assert.equal(add.length, 1, 'one add call');
  assert.equal(add[0].due, '2026-12-13', 'dated the local calendar day, not the host day');
  const ids = rows(d);
  assert.equal(ids.filter((i) => i === 'new2').length, 1, 'the new task is drawn once: ' + ids);
  assert.equal(new Set(ids).size, ids.length, 'no row twice: ' + ids);
  assert.ok(!ids.includes('laptop'), 'a task for local tomorrow is not in Today: ' + ids);
  assert.ok(!/Tomorrow/.test(d.getElementById('items').textContent), 'no Tomorrow label in Today');
  assert.ok(/Today/.test(dueText(d, 'new2')), 'its label says Today: ' + dueText(d, 'new2'));
  done();
});

test('Local midnight: the Today task turns overdue, its saved date is untouched, tomorrow\'s becomes Today', async () => {
  const { w, d, done } = await frame(360);
  w.tasks.push(w.T('old', 'Old', { due: '2026-12-13' }), w.T('next', 'Next', { due: '2026-12-14' }));
  w.rev++;
  w.nowLocal = [2026, 11, 14, 0, 5];
  w.hostToday = '2026-12-14';
  w.fake.listeners[0]({ type: 'feed' });
  await tick(300);
  assert.deepEqual(rows(d), ['old', 'next'], 'both listed once');
  assert.ok(/Overdue/.test(d.getElementById('items').textContent), 'old is under Overdue');
  assert.ok(/Yesterday/.test(dueText(d, 'old')), 'old labelled by its own day: ' + dueText(d, 'old'));
  assert.ok(/Today/.test(dueText(d, 'next')), 'next is Today now: ' + dueText(d, 'next'));
  assert.equal(w.fake.calls.filter(([n]) => n === 'tasks.update').length, 0, 'no stored date rewritten');
  assert.equal(w.tasks.find((t) => t.id === 'old').due, '2026-12-13', 'saved date unchanged');
  done();
});

test('Host behind the person (host says Dec 13 at 00:30 Dec 14 local): local day still decides', async () => {
  const { w, d, done } = await frame(360);
  w.tasks.push(w.T('old', 'Old', { due: '2026-12-13' }), w.T('next', 'Next', { due: '2026-12-14' }));
  w.rev++;
  w.nowLocal = [2026, 11, 14, 0, 30];
  w.hostToday = '2026-12-13';
  w.fake.listeners[0]({ type: 'feed' });
  await tick(300);
  assert.deepEqual(rows(d), ['old', 'next']);
  assert.ok(/Today/.test(dueText(d, 'next')), dueText(d, 'next'));
  done();
});

test('Selection bar at 320px: a direct Complete button, valid only when it fits the whole selection', async () => {
  const { w, d, done } = await frame(320);
  w.tasks.push(w.T('a', 'Alpha', { due: '2026-12-13' }), w.T('b', 'Bravo', { due: '2026-12-13' }), w.T('c', 'Charlie', { due: '2026-12-13', done: true, done_at: 1 }));
  w.rev++;
  w.fake.listeners[0]({ type: 'feed' });
  await tick(300);
  const ev = (el, type, o = {}) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...o }));
  for (const id of ['a', 'b']) { const t = d.querySelector(`#items .task[data-id="${id}"] .tbody`); ev(t, 'mousedown', { ctrlKey: true }); ev(t, 'click', { ctrlKey: true }); }
  await tick(50);
  const bar = d.getElementById('selbar');
  const btn = [...bar.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Complete');
  assert.ok(btn, 'bar has Complete: ' + bar.textContent);
  assert.ok(bar.scrollWidth <= bar.clientWidth + 1, 'bar fits at 320px');
  assert.ok([...bar.querySelectorAll('button')].every((b) => b.getBoundingClientRect().right <= 320), 'buttons inside 320px');
  btn.click();
  await tick(300);
  const done_ = w.fake.calls.filter(([n]) => n === 'tasks.complete').map(([, a]) => a.id).sort();
  assert.deepEqual(done_, ['a', 'b'], 'completes both selected');
  done();
});

test('Tasks move menu exposes more than eight destinations at phone width', async () => {
  const { w, d, done } = await frame(320);
  try {
    w.extraLists = Array.from({ length: 20 }, (_, i) => ({
      id: 'extra' + i, name: 'Destination ' + i, mode: i === 18 ? 'read' : 'owner',
      color: 'blue', icon: 'list', count: 0, shared: false, members: [],
    }));
    w.tasks.push(w.T('move', 'Move me', { due: '2026-12-13' }));
    w.rev++;
    w.fake.listeners[0]({ type: 'feed' });
    await tick(300);
    const row = d.querySelector('.task[data-id="move"]');
    assert.ok(row, 'task visible');
    row.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 100 }));
    const menu = d.querySelector('[role="menu"]');
    assert.ok(menu, 'context menu visible');
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const last = items.find((el) => el.textContent.trim() === 'Move to Destination 19');
    assert.ok(last, 'the last writable list is present');
    assert.ok(!items.some((el) => el.textContent.trim() === 'Move to Destination 18'), 'read-only list stays unavailable');
    assert.ok(menu.scrollHeight > menu.clientHeight, 'long menu scrolls rather than clipping offscreen');
    assert.ok(menu.getBoundingClientRect().bottom <= w.innerHeight, 'menu fits inside viewport');
    menu.scrollTop = menu.scrollHeight;
    assert.ok(menu.scrollTop > 0, 'the menu can scroll to later options');
    last.click();
    await tick(100);
    assert.deepEqual(w.fake.calls.find(([name]) => name === 'tasks.move'), ['tasks.move', { id: 'move', from: 'home', list: 'extra19' }]);
  } finally { done(); }
});
