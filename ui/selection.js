// Selection in the task list, kept apart from focus: `focus` is the one row the keyboard is on,
// `anchor` is where a Shift range starts, and `ids` is the set of selected task IDs. Every
// function takes the rows in visible order (an array of IDs, top to bottom, across sections) and
// returns a new state; none touches the DOM, so the browser suite and app.js share them.

/** A state with nothing focused or selected. */
export function empty() { return { focus: null, anchor: null, ids: new Set() }; }

const has = (order, id) => id != null && order.includes(id);

/** The IDs from a to b inclusive, in visible order (either direction); [] if one is not visible. */
export function range(order, a, b) {
  const i = order.indexOf(a), j = order.indexOf(b);
  if (i < 0 || j < 0) return [];
  return order.slice(Math.min(i, j), Math.max(i, j) + 1);
}

/** The selected IDs in visible order. */
export function ordered(s, order) { return order.filter((id) => s.ids.has(id)); }

/** Drops what is no longer visible: selected IDs, and the focus or anchor row. */
export function prune(s, order) {
  const ids = new Set(ordered(s, order));
  return { focus: has(order, s.focus) ? s.focus : null, anchor: has(order, s.anchor) ? s.anchor : null, ids };
}

/**
 * A click (or tap in Select mode) on row id. shift: the visible range from the anchor (or, when
 * the anchor has gone, from the focus; with neither, just this row, which becomes the anchor).
 * toggle (Ctrl/Cmd, or a tap in Select mode): adds or removes this row. shift+toggle adds the
 * range to what is already selected. Neither: focuses the row and clears the selection.
 */
export function click(s, id, order, { shift = false, toggle = false } = {}) {
  if (!has(order, id)) return s;
  if (shift) {
    const from = has(order, s.anchor) ? s.anchor : has(order, s.focus) ? s.focus : null;
    if (from == null) return { focus: id, anchor: id, ids: new Set([id]) };
    const ids = toggle ? new Set(ordered(s, order)) : new Set();
    for (const x of range(order, from, id)) ids.add(x);
    return { focus: id, anchor: from, ids };
  }
  if (toggle) {
    const ids = new Set(ordered(s, order));
    if (ids.has(id)) ids.delete(id); else ids.add(id);
    return { focus: id, anchor: id, ids };
  }
  return { focus: id, anchor: id, ids: new Set() };
}

/** Moves the keyboard focus: delta rows (+1, -1), or to 'home' / 'end'. shift extends a range
 * from the anchor (the old focus when there is none); otherwise the selection stays as it is. */
export function step(s, order, to, { shift = false } = {}) {
  if (!order.length) return s;
  const i = order.indexOf(s.focus);
  let j;
  if (to === 'home') j = 0;
  else if (to === 'end') j = order.length - 1;
  else j = i < 0 ? (to > 0 ? 0 : order.length - 1) : Math.max(0, Math.min(order.length - 1, i + to));
  const id = order[j];
  if (!shift) return { focus: id, anchor: id, ids: new Set(ordered(s, order)) };
  const from = has(order, s.anchor) ? s.anchor : has(order, s.focus) ? s.focus : id;
  return { focus: id, anchor: from, ids: new Set(range(order, from, id)) };
}

/** Space on the focused row: toggles it. */
export function toggleFocus(s, order) { return s.focus == null ? s : click(s, s.focus, order, { toggle: true }); }

/** Ctrl/Cmd+A: every visible row (only visible ones: hidden or filtered tasks never join). */
export function all(s, order) { return { focus: has(order, s.focus) ? s.focus : order[0] ?? null, anchor: has(order, s.anchor) ? s.anchor : order[0] ?? null, ids: new Set(order) }; }

/** Escape: nothing selected; the focus stays where it is. */
export function clear(s) { return { focus: s.focus, anchor: s.focus, ids: new Set() }; }

/** A marquee: `base` (what was selected before, kept when a modifier was held) plus the rows the
 * rectangle crosses, in visible order. */
export function sweep(base, hits, order) {
  const ids = new Set(ordered(base, order));
  for (const id of hits) if (has(order, id)) ids.add(id);
  return { focus: base.focus, anchor: base.anchor, ids };
}

/**
 * What a menu opened on row id acts on. Inside the selection: the whole selection, kept. Outside
 * it: only that row, and the selection collapses to it (focus moves there, nothing else stays
 * selected), so what is highlighted is what the menu acts on.
 */
export function targetFor(s, id, order) {
  if (s.ids.has(id) && has(order, id)) return { state: { ...s, focus: id }, ids: ordered(s, order) };
  return { state: { focus: id, anchor: id, ids: new Set() }, ids: [id] };
}

/** After a group action: the failed IDs stay selected (those still visible); the rest drop. */
export function keepOnly(s, ids, order) {
  const want = new Set(ids);
  return prune({ ...s, ids: new Set(order.filter((id) => want.has(id))) }, order);
}
