// The quiet layout, in a real 320px and 360px frame running the app on synthetic long titles:
// the bulk bar exists only while something is selected, and nothing overflows sideways.
import { test, assert } from '../../../ui/kit/testing.js';

const tick = (ms) => new Promise((r) => setTimeout(r, ms));
async function frame(width, height = 700) {
  const f = document.createElement('iframe');
  Object.assign(f.style, { width: width + 'px', height: height + 'px', border: '0', position: 'absolute', left: '0', top: '0', visibility: 'hidden' });
  f.src = 'frame.html';
  document.body.append(f);
  for (let i = 0; i < 100 && !f.contentWindow.frameReady; i++) await tick(50);
  assert.ok(f.contentWindow.frameReady, 'frame loaded');
  return { w: f.contentWindow, d: f.contentDocument, done: () => f.remove() };
}
const ev = (w, el, type, opts = {}) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...opts }));

for (const width of [320, 360]) {
  test(`quiet tasks at ${width}px: bulk bar hidden with no selection, shown with one, no sideways overflow`, async () => {
    const { w, d, done } = await frame(width);
    const bar = d.getElementById('selbar');
    const over = () => Math.max(0, d.documentElement.scrollWidth - width, d.getElementById('scroll').scrollWidth - d.getElementById('scroll').clientWidth);
    assert.ok(d.querySelectorAll('#items .task').length === 3, 'rows drawn');
    assert.ok(bar.hidden, 'no selection: no bulk bar');
    assert.equal(d.querySelectorAll('#selbar button').length, 0, 'no bar buttons in the page');
    assert.ok(!d.getElementById('quick').hidden, 'quick add is the bottom bar');
    assert.equal(over(), 0, 'rest: no overflow');
    const t = d.querySelector('#items .task[data-id="b"] .tbody');
    ev(w, t, 'mousedown', { ctrlKey: true }); ev(w, t, 'click', { ctrlKey: true });
    await tick(30);
    assert.ok(!bar.hidden, 'one selected: the bar shows');
    assert.ok(bar.textContent.includes('1 task selected'), bar.textContent);
    assert.ok(d.getElementById('quick').hidden, 'the bar replaces quick add');
    assert.equal(over(), 0, 'selected: no overflow');
    assert.ok(bar.scrollWidth <= bar.clientWidth + 1, 'bar fits');
    const row = d.querySelector('#items .task[data-id="b"]');
    assert.equal(row.getAttribute('aria-selected'), 'true');
    assert.notEqual(d.defaultView.getComputedStyle(row.querySelector('.pick')).display, 'none', 'a checked ring marks it, not colour alone');
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await tick(30);
    assert.ok(bar.hidden, 'Escape clears the selection and the bar');
    done();
  });
}

for (const width of [320, 360]) {
  test(`Tasks at ${width}px: one Sol switcher in the active view`, async () => {
    const { d, done } = await frame(width);
    const visible = () => [...d.querySelectorAll('sol-nav button')].filter(b => b.getClientRects().length);
    assert.equal(visible().length, 1, 'open list has one switcher');
    assert.ok(d.querySelector('#bar').contains(visible()[0]), 'switcher is in the open-list header');
    d.querySelector('#app').dataset.screen = 'lists';
    assert.equal(visible().length, 1, 'list picker has one switcher');
    assert.ok(d.querySelector('.side-head').contains(visible()[0]), 'switcher is in the list-picker header');
    done();
  });
}


test('large text at 320px: bulk count and all actions remain visible and usable', async () => {
  const { w, d, done } = await frame(320, 340);
  try {
    const bar = d.getElementById('selbar');
    for (const id of ['a', 'b']) {
      const t = d.querySelector('#items .task[data-id="' + id + '"] .tbody');
      ev(w, t, 'mousedown', { ctrlKey: true }); ev(w, t, 'click', { ctrlKey: true });
    }
    const count = bar.querySelector('.selcount');
    const buttons = [...bar.querySelectorAll('button')];
    for (const el of [count, ...buttons]) el.style.fontSize = (parseFloat(w.getComputedStyle(el).fontSize) * 2) + 'px';
    assert.ok(count.clientWidth > 0 && count.scrollWidth <= count.clientWidth + 1, 'count fits without truncation');
    const bounds = bar.getBoundingClientRect();
    assert.ok(buttons.length >= 3, 'Complete, Actions and Clear are shown');
    for (const button of buttons) {
      const rect = button.getBoundingClientRect();
      assert.ok(rect.width >= 44 && rect.height >= 44, 'touch-sized control');
      assert.ok(rect.left >= bounds.left && rect.right <= bounds.right + 1 && rect.bottom <= w.innerHeight, 'control stays in view');
    }
    bar.querySelector('[data-act="sel-clear"]').click();
    assert.ok(bar.hidden, 'clear still works');
  } finally { done(); }
});
