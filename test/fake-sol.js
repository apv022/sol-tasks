// A stand-in for /sol.js in the browser suite (test/index.html maps it here): the real html, raw
// and render, with call, events and people answered from synthetic data and recorded.
export { html, raw, render, esc } from '/sdk/js/sol.js';

export const fake = {
  calls: [],
  listeners: [],
  snapshot: () => ({ rev: 1, today: '2026-11-18', lists: [], tasks: [] }),
  /** Answers a write; may return a promise (to hold a call open) or throw (to fail it). */
  answer: () => ({}),
};

export async function call(name, args) {
  fake.calls.push([name, args]);
  return name === 'tasks.snapshot' ? fake.snapshot(args) : fake.answer(name, args);
}

export function events(_opts, onEvent) {
  fake.listeners.push(onEvent);
  return () => {};
}

export const people = async () => [];
