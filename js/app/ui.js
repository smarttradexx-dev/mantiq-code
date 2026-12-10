// js/app/ui.js — أدوات مساعدة مشتركة للواجهة

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export function toast(message, type = 'info', ms = 3200) {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const colors = {
    info: 'border-brand-soft/40 text-brand-soft',
    success: 'border-emerald-500/50 text-emerald-400',
    error: 'border-rose-500/50 text-rose-400',
    warn: 'border-amber-500/50 text-amber-400'
  };
  const el = document.createElement('div');
  el.className = 'mc-panel mc-fade rounded-xl px-4 py-2.5 text-sm font-semibold border ' + (colors[type] || colors.info);
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; el.style.transition = 'all .3s'; }, ms - 300);
  setTimeout(() => el.remove(), ms);
}

export function modal(html) {
  const host = document.getElementById('modalHost');
  const card = document.getElementById('modalCard');
  card.innerHTML = html;
  host.classList.remove('hidden');
  host.classList.add('flex');
  const close = () => { host.classList.add('hidden'); host.classList.remove('flex'); };
  host.onclick = (e) => { if (e.target === host) close(); };
  return close;
}

// ---------- تلوين الصياغة ----------
const PY_KEYWORDS = ['def','if','elif','else','for','while','in','not','and','or','return','break','continue','import','from','as','pass','True','False','None','lambda','class','with','try','except','global','nonlocal','is','del','raise','yield'];
const JS_KEYWORDS = ['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','new','class','try','catch','finally','throw','typeof','instanceof','this','null','undefined','true','false','async','await','yield','delete','void','of','in'];
const BUILTINS = ['print','len','range','str','int','float','bool','list','dict','sum','min','max','abs','round','sorted','enumerate','zip','type','isinstance','console','log','Math','Number','String','Boolean','parseInt','parseFloat','Array','Object','JSON'];

const TOKEN_RE = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|#[^\n]*|\/\/[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b|\s+|[^\s\w])/g;

export function highlight(code, lang = 'python') {
  const kws = new Set(lang === 'python' ? PY_KEYWORDS : JS_KEYWORDS);
  let out = '';
  let m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(code)) !== null) {
    const t = m[0];
    if (t.startsWith('#') || t.startsWith('//')) out += '<span class="tok-com">' + esc(t) + '</span>';
    else if (/^["'`]/.test(t)) out += '<span class="tok-str">' + esc(t) + '</span>';
    else if (/^\d/.test(t)) out += '<span class="tok-num">' + esc(t) + '</span>';
    else if (/^[A-Za-z_$]/.test(t)) {
      let cls = '';
      if (kws.has(t)) cls = 'tok-kw';
      else if (BUILTINS.includes(t)) cls = 'tok-fn';
      else if (t === 'True' || t === 'False' || t === 'true' || t === 'false' || t === 'None' || t === 'null') cls = 'tok-bool';
      out += cls ? '<span class="' + cls + '">' + esc(t) + '</span>' : esc(t);
    } else if (/^\s+$/.test(t)) out += esc(t);
    else out += '<span class="tok-op">' + esc(t) + '</span>';
  }
  return out;
}

export const ICONS = {
  python: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-3 0-4.5.6-4.5 2.4V7h5v1H6c-2 0-3 1.6-3 4.2s1 4.2 2.6 4.2H7V13h4c2 0 2.6-1 2.6-2.6V4.5C13.6 2.6 12.5 2 12 2Zm-2.2 1.4c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7Z"/><path d="M12 22c3 0 4.5-.6 4.5-2.4V17h-5v-1H18c2 0 3-1.6 3-4.2s-1-4.2-2.6-4.2H17v2.4h-4c-2 0-2.6 1-2.6 2.6v5.5C10.4 21.4 11.5 22 12 22Zm2.2-1.4c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7Z"/></svg>',
  js: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h18v18H3V3Zm7.5 13.2c.4.7 1 1 1.9 1 1 0 1.6-.5 1.6-1.2 0-.6-.4-1-1.4-1.4l-.5-.2c-1.6-.7-2.6-1.5-2.6-3.1 0-1.5 1.1-2.6 2.8-2.6 1.1 0 1.9.3 2.5 1.2l-.9 1.2c-.3-.4-.6-.6-1.2-.6s-.9.3-.9.8c0 .5.3.8 1.1 1.1l.5.2c1.9.8 2.9 1.6 2.9 3.3 0 2-1.6 2.9-3.5 2.9-2 0-3.2-.9-3.8-2.1l1-1.1Z"/></svg>',
  brain: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2A3.5 3.5 0 0 0 6 5.5 3.5 3.5 0 0 0 3.5 9 3.5 3.5 0 0 0 5 15.6 3.5 3.5 0 0 0 9 19a3 3 0 0 0 3.5-3V5A3 3 0 0 0 9.5 2Z"/><path d="M14.5 2A3.5 3.5 0 0 1 18 5.5 3.5 3.5 0 0 1 20.5 9a3.5 3.5 0 0 1-1.5 6.6A3.5 3.5 0 0 1 15 19a3 3 0 0 1-3.5-3V5A3 3 0 0 1 14.5 2Z"/></svg>',
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>',
  play: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  reset: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  next: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="m9 6 6 6-6 6z"/></svg>',
  prev: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="m15 6-6 6 6 6z"/></svg>',
  copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  memory: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10v4M11 10v4M15 10v4M19 10v4M7 3v3M12 3v3M17 3v3"/></svg>',
  warn: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
  puzzle: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13h-2.5a2.5 2.5 0 1 1 2.5-2.5V13H22v5h-3v-2.5a2.5 2.5 0 1 0-2.5 2.5H19v2.5a2.5 2.5 0 1 1-2.5-2.5H13V18H8v3a2.5 2.5 0 1 1-2.5-2.5V18H2v-5h3.5A2.5 2.5 0 1 1 3 10.5H2V8h5v3.5A2.5 2.5 0 1 0 10 9.5V8h5V5a2.5 2.5 0 1 1 2.5 2.5H20V13Z"/></svg>',
  spark: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M18.4 5.6l-2.9 2.9M8.5 15.5l-2.9 2.9"/></svg>',
  quiz: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.2 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>',
  book: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>',
  menu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
};
