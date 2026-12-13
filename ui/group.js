// Actions on a group of selected tasks: which ones are valid for the whole selection, and a runner
// that calls the existing per-task actions one at a time on IDs captured up front, reporting each
// failure instead of assuming all went through. No DOM here; app.js and the browser suite share it.

const canWrite = (list) => !!list && list.mode !== 'read';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * A selected subtask whose parent is also selected travels with the parent on a move (moving the
 * parent copies its subtasks), so it is "carried": no call of its own.
 */
export function carried(tasks) {
  const ids = new Set(tasks.map((t) => t.id));
  return new Set(tasks.filter((t) => t.parent && ids.has(t.parent)).map((t) => t.id));
}

/**
 * The operations valid for every task in the selection, given the lists (with their mode).
 * complete: all open and writable. reopen: all done and writable. moveTo: the writable lists the
 * group can go to; empty when any task is read-only, or is a subtask whose parent is not also
 * selected (a lone subtask would come out of its parent), or every task is already there.
 */
export function validActions(tasks, lists) {
  const none = { complete: false, reopen: false, moveTo: [] };
  if (!tasks.length) return none;
  const listOf = (id) => lists.find((l) => l.id === id);
  const writable = tasks.every((t) => canWrite(listOf(t.list)));
  if (!writable) return none;
  const ride = carried(tasks);
  const movers = tasks.filter((t) => !ride.has(t.id));
  const movable = movers.every((t) => !t.parent);
  return {
    complete: tasks.every((t) => !t.done),
    reopen: tasks.every((t) => t.done),
    moveTo: movable ? lists.filter((l) => canWrite(l) && movers.some((t) => t.list !== l.id)) : [],
  };
}

/**
 * The calls for moving tasks (in the order given: visible order, which is drag order in a list)
 * to list dest: one per task not carried and not already in dest. Each lands after the last, so
 * their order among themselves is kept.
 */
export function movePlan(tasks, dest) {
  const ride = carried(tasks);
  const calls = [], skipped = [];
  for (const t of tasks) {
    if (ride.has(t.id)) continue;
    if (t.list === dest) skipped.push(t.id); else calls.push(t.id);
  }
  const riders = {};
  for (const t of tasks) if (ride.has(t.id)) (riders[t.parent] ||= []).push(t.id);
  return { calls, skipped, riders };
}

/**
 * Runs fn(id) for each ID, one after another (so moves keep their order and a recurring task's
 * next occurrence is written per task). The list is copied before the first await, so a
 * selection that changes meanwhile cannot change what is acted on. Resolves {ok, failed}, where
 * failed is [{id, error}]; it never rejects. onEach(id, error) runs after each call.
 */
export async function runEach(ids, fn, onEach) {
  const todo = [...ids];
  const ok = [], failed = [];
  for (const id of todo) {
    let err = null;
    try { await fn(id); ok.push(id); } catch (e) { err = e || new Error('failed'); failed.push({ id, error: err }); }
    onEach?.(id, err);
  }
  return { ok, failed };
}

/** The IDs a failure leaves selected: the failed ones, plus subtasks that rode with a failed parent. */
export function failedIDs(result, riders = {}) {
  const out = [];
  for (const f of result.failed) out.push(f.id, ...(riders[f.id] || []));
  return out;
}

/**
 * What to tell the person after a group action. verb is past tense ("Completed", "Moved").
 * total counts the tasks acted on; extra is appended to an all-success message.
 */
export function summary(verb, total, result, extra = '') {
  const bad = result.failed.length;
  if (!bad) return { kind: 'info', text: `${verb} ${plural(total, 'task')}${extra}` };
  const why = result.failed[0].error?.message || String(result.failed[0].error);
  const done = total - bad;
  return {
    kind: 'error',
    text: `${verb} ${done} of ${plural(total, 'task')}. ${bad} couldn’t be ${verb.toLowerCase()} (${why}) and ${bad === 1 ? 'is' : 'are'} still selected.`,
  };
}
