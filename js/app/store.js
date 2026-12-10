// js/app/store.js — حالة التطبيق المحفوظة في LocalStorage
const KEY = 'mantiqcode.v1';

const DEFAULTS = {
  theme: 'dark',
  langMode: 'python',
  completed: {},          // lessonId -> ISO timestamp
  quiz: {},               // lessonId -> { score, total }
  puzzles: {},            // lessonId -> true
  sandbox: { python: '', javascript: '' },
  lastLesson: null,
  seenIntro: false
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    return { ...structuredClone(DEFAULTS), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

let state = load();
const listeners = new Set();

export const store = {
  get state() { return state; },
  get(key) { return state[key]; },
  set(key, value) {
    state[key] = value;
    persist();
    listeners.forEach((fn) => fn(key, value, state));
  },
  patch(obj) {
    Object.assign(state, obj);
    persist();
    listeners.forEach((fn) => fn(null, null, state));
  },
  toggleComplete(lessonId) {
    if (state.completed[lessonId]) delete state.completed[lessonId];
    else state.completed[lessonId] = new Date().toISOString();
    persist();
    listeners.forEach((fn) => fn('completed', state.completed, state));
    return Boolean(state.completed[lessonId]);
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  reset() { state = structuredClone(DEFAULTS); persist(); }
};

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* التخزين ممتلئ أو محظور */ }
}

export function completedCount() { return Object.keys(state.completed).length; }
export function progressPercent(total) {
  if (!total) return 0;
  return Math.round((completedCount() / total) * 100);
}
