// js/app/lesson.js — عرض الدرس: ثلاث لوحات (شرح / كود / ذاكرة) + مختبر المنطق + الاختبار
import { esc, highlight, toast, ICONS } from './ui.js';
import { store } from './store.js';
import { Tracer, renderCodeLines, renderVars, renderHeap, renderOutput, renderStack } from './tracer.js';
import { renderPuzzle } from './puzzle.js';
import { renderQuiz } from './quiz.js';
import { nextLesson, prevLesson } from './data.js';

let ctx = null;   // حالة العرض الحالية

export function renderLessonView(curriculum, lessonData, hooks = {}) {
  const host = document.getElementById('viewLesson');
  const unit = curriculum.units.find((u) => (u.lessons || []).includes(lessonData.id));
  const unitIndex = curriculum.units.indexOf(unit);
  const lessonIndex = unit ? (unit.lessons || []).indexOf(lessonData.id) : 0;
  const mode = store.get('langMode') || 'python';
  const isCompare = mode === 'compare';

  ctx = {
    curriculum, lesson: lessonData, hooks,
    lang: isCompare ? 'python' : mode,
    compare: isCompare,
    tracer: null,
    tab: 'lesson',
    mobilePanel: 'explain',
    activeLine: null,
    lastSnapshot: null,
    changedVars: new Set()
  };

  const py = (lessonData.code?.python || []).join('\n');
  const js = (lessonData.code?.javascript || []).join('\n');
  ctx.source = { python: py, javascript: js };

  host.innerHTML = `
    <div class="px-3 lg:px-5 pt-3.5 shrink-0">
      <div class="flex items-start gap-3 flex-wrap">
        <div class="flex-1 min-w-[240px]">
          <div class="flex items-center gap-2 text-[11px] mc-faint flex-wrap">
            <span class="mc-chip" style="border-color:rgba(16,185,129,.3);color:var(--mc-emerald-soft)">${esc(unit?.title || '')}</span>
            <span dir="ltr">الدرس ${lessonIndex + 1} / ${unit?.lessonList?.length || 3}</span>
            <span>•</span>
            <span>${esc(lessonData.duration || 25)} دقيقة</span>
          </div>
          <h1 class="text-lg lg:text-2xl font-extrabold mt-1.5 leading-snug mc-text">${esc(lessonData.title)}</h1>
          <p class="text-[12.5px] lg:text-sm mc-muted mt-1">${esc(lessonData.subtitle || '')}</p>
        </div>
        <div class="flex items-center gap-2">
          <button id="btnPrev" class="mc-btn !px-2.5" title="الدرس السابق">${ICONS.prev}</button>
          <button id="btnNext" class="mc-btn !px-2.5" title="الدرس التالي">${ICONS.next}</button>
          <button id="btnComplete" class="mc-btn mc-btn-primary">${ICONS.check} <span id="completeLabel">أتممت الدرس</span></button>
        </div>
      </div>

      <div class="mt-3 flex items-center gap-1 overflow-x-auto pb-1">
        <button class="mc-tab active" data-tab="lesson">${ICONS.book} الدرس<span class="hidden sm:inline"> والتحليل</span></button>
        <button class="mc-tab" data-tab="puzzle">${ICONS.puzzle} مختبر<span class="hidden sm:inline"> المنطق</span></button>
        <button class="mc-tab" data-tab="quiz">${ICONS.quiz} اختبار<span class="hidden sm:inline"> سريع</span></button>
        <button class="mc-tab" data-tab="terms">${ICONS.spark} المصطلحات</button>
      </div>
    </div>

    <!-- ================= تبويب الدرس ================= -->
    <div id="tabLesson" class="flex-1 min-h-0 flex flex-col gap-3 p-3 pt-0">
      <!-- شريط الجوال -->
      <div class="lg:hidden flex gap-1 p-1 rounded-xl border mc-panel-2 mc-border">
        <button class="mc-tab flex-1 active" data-mpanel="explain">الشرح</button>
        <button class="mc-tab flex-1" data-mpanel="code">الكود</button>
        <button class="mc-tab flex-1" data-mpanel="memory">المخرجات والذاكرة</button>
      </div>

      <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-y-auto lg:overflow-hidden">
        <!-- اللوحة 1: الشرح -->
        <section class="mc-panel rounded-2xl border mc-border flex flex-col overflow-hidden lg:col-span-4" data-panel="explain">
          <div class="px-3.5 py-2.5 border-b mc-border flex items-center gap-2 shrink-0" style="background:var(--mc-panel-2)">
            <span style="color:var(--mc-emerald-soft)">${ICONS.brain}</span>
            <h2 class="text-[13px] font-bold">الشرح المنطقي والخوارزمي</h2>
          </div>
          <div id="explainBody" class="flex-1 overflow-y-auto mc-scroll-y p-3.5 space-y-4 text-[13px] leading-[1.9]"></div>
        </section>

        <!-- اللوحة 2: المحرر -->
        <section class="mc-panel rounded-2xl border mc-border flex flex-col overflow-hidden lg:col-span-4" data-panel="code">
          <div class="px-2.5 py-2 border-b mc-border flex items-center gap-2 shrink-0 flex-wrap" style="background:var(--mc-panel-2)">
            <div id="codeLangTabs" class="flex gap-1"></div>
            <div class="flex-1"></div>
            <button class="mc-btn !py-1 !px-2 !text-[11.5px]" data-act="copy" title="نسخ الكود">${ICONS.copy}</button>
            <button class="mc-btn !py-1 !px-2 !text-[11.5px]" data-act="reset" title="استعادة الكود الأصلي">${ICONS.reset}</button>
            <button class="mc-btn !py-1 !px-2 !text-[11.5px] mc-btn-primary" data-act="trace">${ICONS.memory} تتبّع</button>
          </div>
          <div id="editorScroll" class="flex-1 min-h-0 overflow-auto" style="direction:ltr">
            <div id="editorHost" class="flex min-h-full"></div>
            <div id="editorTrace" class="mc-hidden flex min-h-full" style="direction:rtl;background:var(--mc-panel)"></div>
          </div>
          <div class="px-3 py-1.5 border-t mc-border text-[10.5px] mc-faint flex items-center justify-between shrink-0">
            <span id="editorHint">يمكنك تعديل الكود وتجربته — التتبّع يعمل على الكود الحالي.</span>
            <span class="mc-kbd" id="editorLangBadge">Python</span>
          </div>
        </section>

        <!-- اللوحة 3: المخرجات والذاكرة -->
        <section class="mc-panel rounded-2xl border mc-border flex flex-col overflow-hidden lg:col-span-4" data-panel="memory">
          <div class="px-2.5 py-2 border-b mc-border flex items-center gap-2 shrink-0 flex-wrap" style="background:var(--mc-panel-2)">
            <div class="flex gap-1" id="memTabs">
              <button class="mc-tab active" data-mem="output">المخرجات</button>
              <button class="mc-tab" data-mem="vars">المتغيّرات</button>
              <button class="mc-tab" data-mem="heap">الذاكرة</button>
              <button class="mc-tab" data-mem="stack">سجلّ الاستدعاءات</button>
            </div>
            <div class="flex-1"></div>
            <div id="traceControls" class="flex items-center gap-1">
              <button class="mc-btn !py-1 !px-2" data-trace="reset" title="إعادة">${ICONS.reset}</button>
              <button class="mc-btn !py-1 !px-2" data-trace="prev" title="السابق">${ICONS.prev}</button>
              <button class="mc-btn !py-1 !px-2 mc-btn-primary" data-trace="next" title="التالي">${ICONS.next}</button>
              <button class="mc-btn !py-1 !px-2" data-trace="run" title="تشغيل كامل">${ICONS.play}</button>
            </div>
          </div>
          <div class="px-3 py-1.5 border-b mc-border flex items-center gap-2 shrink-0 text-[11px] mc-faint" style="background:var(--mc-panel-2)">
            <span id="stepCounter">الخطوة 0</span>
            <div class="flex-1"></div>
            <span id="traceError" class="font-bold" style="color:var(--mc-rose)"></span>
          </div>
          <div id="memBody" class="flex-1 overflow-y-auto mc-scroll-y"></div>
        </section>
      </div>
    </div>

    <!-- ================= تبويب التحدي ================= -->
    <div id="tabPuzzle" class="flex-1 min-h-0 overflow-y-auto mc-scroll-y p-3 pt-0 hidden">
      <div class="max-w-3xl mx-auto w-full" id="puzzleHost"></div>
    </div>

    <!-- ================= تبويب الاختبار ================= -->
    <div id="tabQuiz" class="flex-1 min-h-0 overflow-y-auto mc-scroll-y p-3 pt-0 hidden">
      <div id="quizHost" class="w-full"></div>
    </div>

    <!-- ================= تبويب المصطلحات ================= -->
    <div id="tabTerms" class="flex-1 min-h-0 overflow-y-auto mc-scroll-y p-3 pt-0 hidden">
      <div class="max-w-3xl mx-auto w-full grid sm:grid-cols-2 gap-3" id="termsHost"></div>
    </div>
  `;

  buildExplain();
  buildCode();
  buildMemory();
  buildTerms();
  wire();
  updateCompleteLabel();
  store.set('lastLesson', lessonData.id);
}

function applyPanels() {
  if (!ctx) return;
  const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
  document.querySelectorAll('[data-panel]').forEach((s) => {
    if (isDesktop) s.classList.remove('mc-hidden');
    else s.classList.toggle('mc-hidden', s.dataset.panel !== ctx.mobilePanel);
  });
}

function updateCompleteLabel() {
  const el = document.getElementById('completeLabel');
  if (!el) return;
  const done = Boolean(store.state.completed[ctx.lesson.id]);
  el.textContent = done ? 'مكتمل ✓' : 'أتممت الدرس';
  const btn = document.getElementById('btnComplete');
  if (btn) btn.classList.toggle('mc-btn-primary', !done);
}

// ---------- اللوحة 1: الشرح ----------
function buildExplain() {
  const L = ctx.lesson;
  const host = document.getElementById('explainBody');
  const story = L.story || {};

  host.innerHTML = `
    <div>
      <div class="text-[11px] font-bold mc-faint uppercase mb-2">أهداف الدرس</div>
      <ul class="space-y-1.5">
        ${(L.objectives || []).map((o) => `
          <li class="flex items-start gap-2">
            <span class="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full" style="background:var(--mc-emerald)"></span>
            <span class="text-[12.5px] mc-muted">${esc(o)}</span>
          </li>`).join('')}
      </ul>
    </div>

    <div class="rounded-xl p-3.5 border" style="background:linear-gradient(135deg, rgba(16,185,129,.10), rgba(59,130,246,.08)); border-color:rgba(16,185,129,.25)">
      <div class="flex items-center gap-2 text-[11px] font-bold mc-emerald mb-2">${ICONS.spark} القصة المنطقية</div>
      <p class="text-[13px] leading-[1.95] mc-text mb-2">${esc(story.hook || '')}</p>
      <p class="text-[12.5px] leading-[1.95] mc-muted">${esc(story.problem || '')}</p>
      ${story.realLife ? `<p class="text-[12px] leading-[1.9] mc-faint mt-2.5 pt-2.5 border-t" style="border-color:rgba(16,185,129,.2)">${esc(story.realLife)}</p>` : ''}
      ${story.visual ? `<div class="mt-2.5 rounded-lg px-3 py-2 text-[11.5px] mc-faint" style="background:rgba(2,6,23,.25)">💡 ${esc(story.visual)}</div>` : ''}
    </div>

    <div>
      <div class="text-[11px] font-bold mc-faint uppercase mb-2">فخ الامتحان الجامعي</div>
      <div class="space-y-2.5">
        ${((L.examTrap || {}).items || []).map((it, i) => `
          <div class="rounded-xl border overflow-hidden" style="border-color:rgba(244,63,94,.25)">
            <div class="px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5" style="background:rgba(244,63,94,.12);color:#FDA4AF">${ICONS.warn} ${esc((L.examTrap || {}).title || 'فخ شائع')} — ${i + 1}</div>
            <div class="p-3 space-y-2">
              <div class="text-[12px] mc-code leading-relaxed px-2 py-1 rounded" style="background:rgba(244,63,94,.08);color:#FDA4AF;text-decoration:line-through">✗ ${esc(it.wrong)}</div>
              <div class="text-[12px] mc-code leading-relaxed px-2 py-1 rounded" style="background:rgba(16,185,129,.10);color:var(--mc-emerald-soft)">✓ ${esc(it.right)}</div>
              <div class="text-[12px] mc-muted leading-[1.85]">${esc(it.why)}</div>
            </div>
          </div>`).join('')}
      </div>
    </div>

    <div>
      <div class="text-[11px] font-bold mc-faint uppercase mb-2">الشرح سطراً بسطر — <span id="bdLangLabel"></span></div>
      <div id="breakdownList" class="space-y-1.5"></div>
    </div>
  `;

  renderBreakdown();
}

function renderBreakdown() {
  const host = document.getElementById('breakdownList');
  if (!host) return;
  const lang = ctx.lang;
  const label = document.getElementById('bdLangLabel');
  if (label) label.textContent = lang === 'python' ? 'Python' : 'JavaScript';

  const items = (ctx.lesson.breakdown || {})[lang] || [];
  if (!items.length) {
    host.innerHTML = '<div class="text-xs mc-faint">لا يوجد شرح متاح لهذه اللغة.</div>';
    return;
  }

  host.innerHTML = items.map((b) => `
    <button class="w-full text-right rounded-xl border p-3 transition-colors hover:border-brand-soft" data-bd-line="${b.line}" style="background:var(--mc-panel-2);border-color:var(--mc-border)">
      <div class="flex items-start gap-2.5">
        <span class="shrink-0 mc-code text-[10px] font-bold px-1.5 py-0.5 rounded" style="background:rgba(59,130,246,.14);color:var(--mc-blue-soft)">سطر ${b.line}</span>
        <span class="text-[12.5px] mc-muted leading-[1.9]">${esc(b.why)}</span>
      </div>
    </button>`).join('');

  host.querySelectorAll('[data-bd-line]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const line = Number(btn.dataset.bdLine);
      ctx.activeLine = line;
      highlightLine(line);
      const sc = document.getElementById('editorScroll');
      const el = sc?.querySelector('[data-line="' + line + '"]');
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      toast('تم تظليل السطر ' + line + ' في لوحة الكود', 'info', 1800);
    });
  });
}

// ---------- اللوحة 2: المحرر ----------
function makeEditor(lang, value, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'mc-editor flex-1 min-w-0';
  wrap.dataset.editor = lang;
  wrap.innerHTML = `
    <div class="mc-gutter"><div class="mc-gutter-inner"></div></div>
    <div class="mc-code-area">
      <pre class="mc-pre"></pre>
      <textarea class="mc-textarea" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
    </div>`;
  const ta = wrap.querySelector('textarea');
  const pre = wrap.querySelector('pre');
  const gutter = wrap.querySelector('.mc-gutter-inner');
  ta.value = value || '';

  const paint = () => {
    pre.innerHTML = highlight(ta.value, lang);
    gutter.innerHTML = ta.value.split('\n').map((_, i) => '<div>' + (i + 1) + '</div>').join('');
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
  };
  ta.addEventListener('input', () => { paint(); onChange?.(ta.value); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart, t = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(t);
      ta.selectionStart = ta.selectionEnd = s + 4;
      ta.dispatchEvent(new Event('input'));
    }
  });
  paint();
  return {
    el: wrap, ta, paint, lang,
    get value() { return ta.value; },
    set value(v) { if (ta.value !== v) { ta.value = v; paint(); } }
  };
}

function buildCode() {
  const tabs = document.getElementById('codeLangTabs');
  const scroller = document.getElementById('editorScroll');
  const host = document.getElementById('editorHost');
  const langs = ctx.compare ? ['python', 'javascript'] : [ctx.lang];

  tabs.innerHTML = langs.map((l) => `
    <button class="mc-tab ${l === ctx.lang ? 'active' : ''}" data-clang="${l}">
      ${l === 'python' ? ICONS.python : ICONS.js} ${l === 'python' ? 'Python' : 'JavaScript'}
    </button>`).join('');

  tabs.querySelectorAll('[data-clang]').forEach((b) => {
    b.addEventListener('click', () => {
      ctx.lang = b.dataset.clang;
      tabs.querySelectorAll('[data-clang]').forEach((x) => x.classList.toggle('active', x === b));
      host.querySelectorAll('[data-editor]').forEach((ed) => {
        ed.classList.toggle('mc-active-editor', ed.dataset.editor === ctx.lang);
      });
      renderBreakdown();
      restartTracer();
    });
  });

  host.innerHTML = '';
  host.style.direction = ctx.compare ? 'rtl' : 'ltr';
  ctx.editors = {};
  langs.forEach((l) => {
    const ed = makeEditor(l, ctx.source[l] || '', (v) => {
      ctx.source[l] = v;
      if (l === ctx.lang) restartTracer(true);
    });
    ed.el.classList.toggle('mc-active-editor', l === ctx.lang);
    ed.el.addEventListener('click', () => {
      if (ctx.lang === l) return;
      ctx.lang = l;
      tabs.querySelectorAll('[data-clang]').forEach((x) => x.classList.toggle('active', x.dataset.clang === l));
      host.querySelectorAll('[data-editor]').forEach((x) => x.classList.toggle('mc-active-editor', x.dataset.editor === l));
      renderBreakdown();
      restartTracer();
    });
    ctx.editors[l] = ed;
    host.appendChild(ed.el);
  });

  scroller.addEventListener('scroll', syncGutter);
  ctx.refreshEditor = refreshEditor;
  refreshEditor();
}

function refreshEditor() {
  if (!ctx.editors) return;
  Object.entries(ctx.editors).forEach(([lang, ed]) => { ed.value = ctx.source[lang] || ''; });
  const badge = document.getElementById('editorLangBadge');
  if (badge) badge.textContent = ctx.lang === 'python' ? 'Python' : 'JavaScript';
  const hint = document.getElementById('editorHint');
  if (hint) hint.textContent = ctx.compare
    ? 'وضع المقارنة: كود اللغتين جنباً إلى جنب — التتبّع يتبع اللغة المحدَّدة بالأعلى.'
    : 'يمكنك تعديل الكود وتجربته — التتبّع يعمل على الكود الحالي.';
  syncGutter();
}

function syncGutter() {
  const scroller = document.getElementById('editorScroll');
  if (!scroller) return;
  scroller.querySelectorAll('.mc-gutter').forEach((g) => {
    g.style.height = scroller.clientHeight + 'px';
    const inner = g.querySelector('.mc-gutter-inner');
    if (inner) inner.style.transform = 'translateY(' + (-scroller.scrollTop) + 'px)';
  });
}

function traceBoxHtml(activeLine) {
  const langs = ctx.compare ? ['python', 'javascript'] : [ctx.lang];
  return langs.map((l) => `
    <div class="flex-1 min-w-0" data-trace-lang="${l}">
      ${ctx.compare ? `<div class="px-2 py-1 text-[10.5px] font-bold mc-faint border-b mc-border" style="background:var(--mc-panel-2)">${l === 'python' ? 'Python' : 'JavaScript'}</div>` : ''}
      <div class="mc-highlight mc-code" style="font-size:13.5px;line-height:1.85;direction:ltr;text-align:left">${renderCodeLines(ctx.source[l] || '', l, l === ctx.lang ? activeLine : null)}</div>
    </div>`).join('');
}

function highlightLine(line) {
  const box = document.getElementById('editorTrace');
  const edit = document.getElementById('editorHost');
  if (!box || !edit) return;
  edit.classList.add('mc-hidden');
  box.classList.remove('mc-hidden');
  box.classList.add('flex');
  box.innerHTML = traceBoxHtml(line);
}

// ---------- اللوحة 3: الذاكرة ----------
function buildMemory() {
  const memTabs = document.getElementById('memTabs');
  memTabs.querySelectorAll('[data-mem]').forEach((b) => {
    b.addEventListener('click', () => {
      memTabs.querySelectorAll('[data-mem]').forEach((x) => x.classList.toggle('active', x === b));
      ctx.memTab = b.dataset.mem;
      paintMemory();
    });
  });
  ctx.memTab = 'output';
  paintMemory();
  restartTracer();
}

function paintMemory() {
  const host = document.getElementById('memBody');
  if (!host) return;
  const snap = ctx.lastSnapshot;
  if (ctx.memTab === 'vars') host.innerHTML = renderVars(snap, ctx.changedVars);
  else if (ctx.memTab === 'heap') host.innerHTML = renderHeap(snap);
  else if (ctx.memTab === 'stack') host.innerHTML = renderStack(snap);
  else host.innerHTML = renderOutput(snap?.output || []);
}

function diffVars(prev, cur) {
  const changed = new Set();
  if (!prev || !cur) return changed;
  prev.scopes.forEach((sc) => {
    const nowScope = cur.scopes.find((s) => s.name === sc.name);
    sc.vars.forEach((v) => {
      const now = nowScope?.vars.find((x) => x.name === v.name);
      if (!now || now.value !== v.value) changed.add(sc.name + '.' + v.name);
    });
  });
  cur.scopes.forEach((sc) => {
    const prevScope = prev.scopes.find((s) => s.name === sc.name);
    sc.vars.forEach((v) => {
      const before = prevScope?.vars.find((x) => x.name === v.name);
      if (!before) changed.add(sc.name + '.' + v.name);
    });
  });
  return changed;
}

function restartTracer(keepEditor = false) {
  const code = ctx.source[ctx.lang] || '';
  ctx.tracer = new Tracer(code, ctx.lang, onTracerChange);
  ctx.lastSnapshot = null;
  ctx.changedVars = new Set();
  const counter = document.getElementById('stepCounter');
  if (counter) counter.textContent = 'الخطوة 0';
  const err = document.getElementById('traceError');
  if (err) err.textContent = '';
  if (!keepEditor) {
    const host = document.getElementById('editorHost');
    const box = document.getElementById('editorTrace');
    if (host && box) { host.classList.remove('mc-hidden'); box.classList.add('mc-hidden'); box.classList.remove('flex'); }
  }
  paintMemory();
}

function onTracerChange(tracer) {
  const cur = tracer.current;
  const prevSnap = ctx.lastSnapshot;
  ctx.lastSnapshot = cur?.snapshot || null;
  ctx.changedVars = diffVars(prevSnap, ctx.lastSnapshot);
  const counter = document.getElementById('stepCounter');
  if (counter) counter.textContent = tracer.done
    ? (tracer.error ? 'توقّف التنفيذ عند الخطوة ' + tracer.total : 'اكتمل التنفيذ (' + tracer.total + ' خطوة)')
    : 'الخطوة ' + (tracer.pos + 1);
  const err = document.getElementById('traceError');
  if (err) err.textContent = tracer.error || '';
  if (cur) {
    const code = ctx.source[ctx.lang] || '';
    const box = document.getElementById('editorTrace');
    const edit = document.getElementById('editorHost');
    if (box && edit) {
      edit.classList.add('mc-hidden');
      box.classList.remove('mc-hidden');
      box.classList.add('flex');
      box.innerHTML = traceBoxHtml(cur.line);
    }
  }
  paintMemory();
}

// ---------- التبويبات ----------
function buildTerms() {
  const host = document.getElementById('termsHost');
  const terms = ctx.lesson.keyTerms || [];
  host.innerHTML = terms.length ? terms.map((t) => `
    <div class="rounded-xl p-3.5 border mc-panel" style="border-color:var(--mc-border)">
      <div class="text-[13px] font-bold mc-emerald mb-1">${esc(t.term)}</div>
      <div class="text-[12.5px] mc-muted leading-[1.9]">${esc(t.definition)}</div>
    </div>`).join('') : '<div class="text-xs mc-faint">لا توجد مصطلحات.</div>';
}

function wire() {
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      const tab = b.dataset.tab;
      ctx.tab = tab;
      document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x === b));
      document.getElementById('tabLesson').classList.toggle('hidden', tab !== 'lesson');
      document.getElementById('tabPuzzle').classList.toggle('hidden', tab !== 'puzzle');
      document.getElementById('tabQuiz').classList.toggle('hidden', tab !== 'quiz');
      document.getElementById('tabTerms').classList.toggle('hidden', tab !== 'terms');
      if (tab === 'puzzle') {
        renderPuzzle(ctx.lesson, document.getElementById('puzzleHost'), () => {
          store.patch({ puzzles: { ...store.state.puzzles, [ctx.lesson.id]: true } });
          toast('أتممت مختبر المنطق — أحسنت!', 'success');
          window.dispatchEvent(new CustomEvent('mc:progress'));
        });
      }
      if (tab === 'quiz') renderQuiz(ctx.lesson, document.getElementById('quizHost'));
    });
  });

  document.querySelectorAll('[data-mpanel]').forEach((b) => {
    b.addEventListener('click', () => {
      ctx.mobilePanel = b.dataset.mpanel;
      document.querySelectorAll('[data-mpanel]').forEach((x) => x.classList.toggle('active', x === b));
      applyPanels();
    });
  });

  document.getElementById('editorTrace')?.addEventListener('click', (e) => {
    const lineEl = e.target.closest('[data-line]');
    if (!lineEl) return;
    const line = Number(lineEl.dataset.line);
    const item = document.querySelector('[data-bd-line="' + line + '"]');
    if (item) {
      document.querySelectorAll('.mc-bd-focus').forEach((x) => x.classList.remove('mc-bd-focus'));
      item.classList.add('mc-bd-focus');
      item.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input') return;
    if (ctx.tab !== 'lesson' || !ctx.tracer) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); ctx.tracer.forward(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); ctx.tracer.back(); }
  });

  window.addEventListener('resize', applyPanels);
  applyPanels();

  document.getElementById('btnComplete')?.addEventListener('click', () => {
    const now = store.toggleComplete(ctx.lesson.id);
    updateCompleteLabel();
    window.dispatchEvent(new CustomEvent('mc:progress'));
    toast(now ? 'ممتاز! سُجّل الدرس كمكتمل.' : 'أُلغي تعليم الدرس كمكتمل.', now ? 'success' : 'info');
  });

  document.getElementById('btnNext')?.addEventListener('click', () => {
    const n = nextLesson(ctx.curriculum, ctx.lesson.id);
    if (n) ctx.hooks.navigate(n.id);
    else toast('هذا آخر درس في المنهج — أحسنت!', 'success');
  });

  document.getElementById('btnPrev')?.addEventListener('click', () => {
    const p = prevLesson(ctx.curriculum, ctx.lesson.id);
    if (p) ctx.hooks.navigate(p.id);
    else toast('أنت في أول درس.', 'info');
  });

  document.querySelectorAll('[data-act]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'copy') {
        const code = ctx.source[ctx.lang] || '';
        navigator.clipboard?.writeText(code).then(
          () => toast('نُسخ الكود إلى الحافظة', 'success'),
          () => toast('تعذّر النسخ', 'error')
        );
      }
      if (act === 'reset') {
        const L = ctx.lesson;
        ctx.source.python = (L.code?.python || []).join('\n');
        ctx.source.javascript = (L.code?.javascript || []).join('\n');
        refreshEditor();
        restartTracer();
        toast('استُعيد الكود الأصلي للدرس', 'info');
      }
      if (act === 'trace') {
        const box = document.getElementById('editorTrace');
        const edit = document.getElementById('editorHost');
        if (box.classList.contains('mc-hidden')) {
          box.classList.remove('mc-hidden');
          box.classList.add('flex');
          edit.classList.add('mc-hidden');
          ctx.tracer?.reset();
          onTracerChange(ctx.tracer);
          toast('التتبّع مُفعّل — اضغط "التالي" للتنفيذ خطوة بخطوة', 'info');
        } else {
          box.classList.add('mc-hidden');
          box.classList.remove('flex');
          edit.classList.remove('mc-hidden');
        }
      }
    });
  });

  document.querySelectorAll('[data-trace]').forEach((b) => {
    b.addEventListener('click', () => {
      const t = ctx.tracer;
      if (!t) return;
      const act = b.dataset.trace;
      if (act === 'next') t.forward();
      if (act === 'prev') t.back();
      if (act === 'reset') t.reset();
      if (act === 'run') { t.runAll(); }
    });
  });

  window.addEventListener('resize', syncGutter);
}
