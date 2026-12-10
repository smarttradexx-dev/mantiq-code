// js/app/sandbox.js — مساحة الكود الحر (Pyodide لبايثون + iframe آمن لجافاسكربت)
import { esc, highlight, toast, ICONS } from './ui.js';
import { store } from './store.js';

let pyodideInstance = null;
let pyodideLoading = null;
let jsFrame = null;
let state = { lang: 'python', running: false, watchdog: null };

const PYODIDE_SRC = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';

export function renderSandbox(hooks = {}) {
  const host = document.getElementById('viewSandbox');
  host.innerHTML = `
    <div class="px-3 lg:px-5 pt-3.5 shrink-0">
      <div class="flex items-start gap-3 flex-wrap">
        <div class="flex-1 min-w-[240px]">
          <h1 class="text-lg lg:text-2xl font-extrabold mc-text flex items-center gap-2">${ICONS.spark} مساحة الكود الحر</h1>
          <p class="text-[12.5px] mc-muted mt-1">الصق أي كود جامعي من أمواجك وجرّبه فوراً. بايثون يعمل بمحرك Pyodide داخل المتصفح، وجافاسكربت تعمل داخل إطار معزول.</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="flex gap-1 p-1 rounded-xl border mc-panel-2 mc-border">
            <button class="mc-tab active" data-slang="python">${ICONS.python} Python</button>
            <button class="mc-tab" data-slang="javascript">${ICONS.js} JavaScript</button>
          </div>
          <button id="sbRun" class="mc-btn mc-btn-primary">${ICONS.play} تشغيل</button>
          <button id="sbClear" class="mc-btn">مسح</button>
        </div>
      </div>
    </div>

    <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 p-3 pt-0">
      <section class="mc-panel rounded-2xl border mc-border flex flex-col overflow-hidden">
        <div class="px-3 py-2 border-b mc-border flex items-center gap-2 shrink-0" style="background:var(--mc-panel-2)">
          <span class="text-[12.5px] font-bold">الكود المُدخل</span>
          <div class="flex-1"></div>
          <span id="sbStatus" class="text-[11px] mc-faint">جاهز</span>
        </div>
        <div id="sbScroll" class="flex-1 min-h-0 overflow-auto" style="direction:ltr">
          <div class="mc-editor">
            <div id="sbGutter" class="mc-gutter"><div id="sbGutterInner" class="mc-gutter-inner"></div></div>
            <div class="mc-code-area">
              <pre id="sbPre" class="mc-pre"></pre>
              <textarea id="sbText" class="mc-textarea" spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>
        </div>
      </section>

      <section class="mc-panel rounded-2xl border mc-border flex flex-col overflow-hidden">
        <div class="px-3 py-2 border-b mc-border flex items-center gap-2 shrink-0" style="background:var(--mc-panel-2)">
          <span class="text-[12.5px] font-bold">المخرجات</span>
          <div class="flex-1"></div>
          <button id="sbCopy" class="mc-btn !py-1 !px-2 !text-[11.5px]">${ICONS.copy} نسخ</button>
        </div>
        <div id="sbOut" class="flex-1 min-h-0 overflow-y-auto mc-scroll-y mc-code text-[12.5px] py-2"></div>
        <div class="px-3 py-1.5 border-t mc-border text-[10.5px] mc-faint shrink-0">
          تنبيه: جافاسكربت تعمل في إطار معزول (sandbox) بلا وصول إلى صفحة المنصة.
        </div>
      </section>
    </div>
  `;

  wireSandbox(hooks);
}

function wireSandbox(hooks) {
  const ta = document.getElementById('sbText');
  const pre = document.getElementById('sbPre');
  const gutterInner = document.getElementById('sbGutterInner');
  const scroller = document.getElementById('sbScroll');
  const out = document.getElementById('sbOut');

  const paint = () => {
    pre.innerHTML = highlight(ta.value, state.lang);
    gutterInner.innerHTML = ta.value.split('\n').map((_, i) => '<div>' + (i + 1) + '</div>').join('');
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
    const g = document.getElementById('sbGutter');
    if (g) g.style.height = scroller.clientHeight + 'px';
  };

  ta.addEventListener('input', () => { paint(); save(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart, t = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(t);
      ta.selectionStart = ta.selectionEnd = s + 4;
      ta.dispatchEvent(new Event('input'));
    }
  });
  scroller.addEventListener('scroll', () => {
    gutterInner.style.transform = 'translateY(' + (-scroller.scrollTop) + 'px)';
  });

  function save() {
    store.set('sandbox', { ...store.state.sandbox, [state.lang]: ta.value });
  }

  function setLang(lang) {
    state.lang = lang;
    document.querySelectorAll('[data-slang]').forEach((b) => b.classList.toggle('active', b.dataset.slang === lang));
    ta.value = store.state.sandbox?.[lang] || defaultCode(lang);
    paint();
  }

  document.querySelectorAll('[data-slang]').forEach((b) => {
    b.addEventListener('click', () => setLang(b.dataset.slang));
  });

  document.getElementById('sbClear').addEventListener('click', () => {
    ta.value = '';
    paint();
    save();
    out.innerHTML = '<div class="px-3 mc-faint text-[12px]">تم المسح.</div>';
  });

  document.getElementById('sbCopy').addEventListener('click', () => {
    const text = out.innerText || '';
    navigator.clipboard?.writeText(text).then(() => toast('نُسخت المخرجات', 'success'), () => toast('تعذّر النسخ', 'error'));
  });

  document.getElementById('sbRun').addEventListener('click', () => run(ta.value));

  setLang(state.lang);
  if (!ta.value) ta.value = defaultCode(state.lang);
  paint();
}

function defaultCode(lang) {
  if (lang === 'python') {
    return `# مساحة الكود الحر — بايثون (Pyodide)
# اكتب كودك هنا ثم اضغط "تشغيل"

students = [
    {"name": "سارة", "score": 92},
    {"name": "أحمد", "score": 78},
    {"name": "ليان", "score": 85}
]

total = 0
for s in students:
    total += s["score"]

average = total / len(students)
print("عدد الطلاب:", len(students))
print("المتوسط:", average)

for s in students:
    if s["score"] >= average:
        print(s["name"], "أعلى من المتوسط")
    else:
        print(s["name"], "أقل من المتوسط")
`;
  }
  return `// مساحة الكود الحر — جافاسكربت (إطار معزول)
const students = [
  { name: "سارة", score: 92 },
  { name: "أحمد", score: 78 },
  { name: "ليان", score: 85 }
];

let total = 0;
for (const s of students) {
  total += s.score;
}

const average = total / students.length;
console.log("عدد الطلاب:", students.length);
console.log("المتوسط:", average);

for (const s of students) {
  if (s.score >= average) {
    console.log(s.name, "أعلى من المتوسط");
  } else {
    console.log(s.name, "أقل من المتوسط");
  }
}
`;
}

function appendOutput(text, kind = 'out') {
  const out = document.getElementById('sbOut');
  if (!out) return;
  const div = document.createElement('div');
  div.className = 'px-3 whitespace-pre-wrap leading-relaxed';
  div.style.color = kind === 'err' ? '#FDA4AF' : kind === 'sys' ? 'var(--mc-faint)' : 'var(--mc-emerald-soft)';
  div.textContent = text;
  out.appendChild(div);
  out.scrollTop = out.scrollHeight;
}

function setStatus(text) {
  const el = document.getElementById('sbStatus');
  if (el) el.textContent = text;
}

async function run(code) {
  const out = document.getElementById('sbOut');
  out.innerHTML = '';
  state.running = true;
  if (state.lang === 'python') await runPython(code);
  else runJavaScript(code);
  state.running = false;
}

async function ensurePyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoading) return pyodideLoading;
  pyodideLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PYODIDE_SRC;
    script.onload = async () => {
      try {
        const py = await window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' });
        pyodideInstance = py;
        resolve(py);
      } catch (e) { reject(e); }
    };
    script.onerror = () => reject(new Error('تعذّر تحميل محرك Pyodide — تحقّق من الاتصال بالإنترنت.'));
    document.head.appendChild(script);
  });
  return pyodideLoading;
}

async function runPython(code) {
  setStatus('جارٍ تحميل Pyodide…');
  appendOutput('⏳ تحميل محرك بايثون (مرة واحدة فقط)…', 'sys');
  let py;
  try {
    py = await ensurePyodide();
  } catch (e) {
    setStatus('فشل التحميل');
    appendOutput('✗ ' + e.message, 'err');
    return;
  }
  setStatus('جارٍ التنفيذ…');
  const lines = [];
  py.setStdout({ batched: (s) => { lines.push(s); } });
  py.setStderr({ batched: (s) => { lines.push('[خطأ] ' + s); } });
  try {
    const result = await py.runPythonAsync(code);
    lines.forEach((l) => appendOutput(l));
    if (result !== undefined && result !== null && lines.length === 0) appendOutput(String(result));
    setStatus('اكتمل التنفيذ');
  } catch (e) {
    lines.forEach((l) => appendOutput(l));
    appendOutput('✗ ' + (e.message || String(e)), 'err');
    setStatus('خطأ في التنفيذ');
  }
}

function runJavaScript(code) {
  setStatus('جارٍ التنفيذ…');
  const safe = code.replace(/<\/script/gi, '<\\/script');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>
(function(){
  function fmt(v){
    try {
      if (typeof v === 'string') return v;
      if (v === null) return 'null';
      if (v === undefined) return 'undefined';
      if (typeof v === 'object') return JSON.stringify(v);
      return String(v);
    } catch(e) { return '[قيمة غير قابلة للطباعة]'; }
  }
  var send = function(kind, text){ parent.postMessage({ kind: kind, text: text }, '*'); };
  ['log','info','warn','error'].forEach(function(k){
    var orig = console[k];
    console[k] = function(){ send('out', Array.prototype.map.call(arguments, fmt).join(' ')); };
  });
  window.onerror = function(msg){ send('err', String(msg)); };
  try {
    ${safe}
    send('done', '');
  } catch(e) {
    send('err', (e && e.message) ? e.message : String(e));
  }
})();
<\/script></body></html>`;

  jsFrame = document.createElement('iframe');
  jsFrame.setAttribute('sandbox', 'allow-scripts');
  jsFrame.setAttribute('aria-hidden', 'true');
  jsFrame.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
  jsFrame.srcdoc = html;
  document.body.appendChild(jsFrame);

  const onMessage = (e) => {
    if (!jsFrame || e.source !== jsFrame.contentWindow) return;
    const d = e.data || {};
    if (d.kind === 'out') appendOutput(d.text);
    else if (d.kind === 'err') { appendOutput('✗ ' + d.text, 'err'); setStatus('خطأ في التنفيذ'); }
    else if (d.kind === 'done') setStatus('اكتمل التنفيذ');
  };
  window.addEventListener('message', onMessage);

  clearTimeout(state.watchdog);
  state.watchdog = setTimeout(() => {
    appendOutput('⏳ ما زال التنفيذ مستمراً… إن كان الكود يتكرر بلا نهاية اضغط "مسح" لإيقافه.', 'sys');
  }, 5000);
}
