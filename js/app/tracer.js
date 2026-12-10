// js/app/tracer.js — متبّع الذاكرة خطوة بخطوة
import { createTracer } from '../core/interpreter.js';
import { esc, highlight } from './ui.js';

export class Tracer {
  constructor(code, lang, onChange) {
    this.code = code;
    this.lang = lang;
    this.onChange = onChange || (() => {});
    this.reset();
  }

  reset() {
    this.tracer = createTracer(this.code, this.lang);
    this.history = [];
    this.pos = -1;
    this.done = false;
    this.error = null;
    this.emit();
  }

  get current() { return this.pos >= 0 ? this.history[this.pos] : null; }
  get total() { return this.history.length; }

  emit() { this.onChange(this); }

  forward() {
    if (this.done) return this.current;
    const r = this.tracer.next();
    if (r.done) {
      this.done = true;
      this.error = r.error || null;
      this.emit();
      return this.current;
    }
    this.history.push({ line: r.line, snapshot: r.snapshot });
    this.pos = this.history.length - 1;
    this.emit();
    return this.current;
  }

  back() {
    if (this.pos <= 0) return this.current;
    const target = this.pos - 1;
    this.reset();
    for (let i = 0; i <= target; i++) this.tracer.next();
    this.pos = target;
    this.done = false;
    this.emit();
    return this.current;
  }

  goto(index) {
    if (index < 0) { this.reset(); return this.current; }
    const target = Math.min(index, this.history.length - 1);
    if (target < this.pos) { this.back(); return this.current; }
    while (this.pos < target && !this.done) this.forward();
    return this.current;
  }

  runAll() {
    let guard = 0;
    while (!this.done && guard++ < 100000) this.forward();
    return this.current;
  }
}

export function renderCodeLines(code, lang, activeLine, changedLines) {
  const lines = code.split('\n');
  return lines.map((ln, i) => {
    const n = i + 1;
    const cls = n === activeLine ? 'line active' : (changedLines && changedLines.has(n) ? 'line changed' : 'line');
    return '<span class="' + cls + '" data-line="' + n + '"><span class="mc-line-no">' + n + '</span>' + highlight(ln, lang) + '</span>';
  }).join('');
}

export function renderVars(snapshot, changed) {
  if (!snapshot) return '<div class="p-4 text-xs mc-faint">اضغط "الخطوة التالية" لبدء التتبّع.</div>';
  const scopes = snapshot.scopes || [];
  if (!scopes.length) return '<div class="p-4 text-xs mc-faint">لا توجد متغيّرات بعد.</div>';
  return scopes.map((sc) => {
    if (!sc.vars.length) return '';
    return `
      <div class="mb-3">
        <div class="px-3 py-1.5 text-[11px] font-bold mc-faint flex items-center gap-2" style="background:var(--mc-panel-2); border-bottom:1px solid var(--mc-border)">
          <span class="mc-code" dir="ltr">${sc.name}</span>
          ${sc.kind === 'function' ? '<span class="mc-chip" style="font-size:9.5px">نطاق دالة</span>' : sc.kind === 'loop' ? '<span class="mc-chip" style="font-size:9.5px">نطاق حلقة</span>' : '<span class="mc-chip" style="font-size:9.5px">نطاق عام</span>'}
          <span class="mc-chip" style="font-size:10px">${sc.vars.length} عنصر</span>
        </div>
        <table class="w-full text-xs">
          <tbody>
            ${sc.vars.map((v) => `
              <tr class="border-b ${changed && changed.has(sc.name + '.' + v.name) ? 'mc-changed-row' : ''}" style="border-color:var(--mc-border-soft)">
                <td class="py-1.5 px-3 mc-code font-bold" style="color:var(--mc-emerald-soft)">${esc(v.name)}</td>
                <td class="py-1.5 px-2 mc-faint whitespace-nowrap">${esc(v.type)}</td>
                <td class="py-1.5 px-2 mc-code" style="color:var(--mc-text)">${esc(v.value)}</td>
                <td class="py-1.5 px-3 mc-code mc-faint text-left whitespace-nowrap">${v.ref ? esc(v.ref) : ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }).join('');
}

export function renderHeap(snapshot) {
  if (!snapshot) return '<div class="p-4 text-xs mc-faint">لا توجد كائنات في الذاكرة بعد.</div>';
  const heap = snapshot.heap || [];
  if (!heap.length) return '<div class="p-4 text-xs mc-faint">لا توجد قوائم أو قواميس مُسنَدة بعد — القيم البسيطة تُخزَّن مباشرة في المتغيّر.</div>';
  return `
    <table class="w-full text-xs">
      <thead>
        <tr class="mc-faint text-[10px]">
          <th class="text-right py-1.5 px-3 font-semibold">العنوان</th>
          <th class="text-right py-1.5 px-2 font-semibold">النوع</th>
          <th class="text-right py-1.5 px-2 font-semibold">المحتوى</th>
        </tr>
      </thead>
      <tbody>
        ${heap.map((o) => `
          <tr class="border-b" style="border-color:var(--mc-border-soft)">
            <td class="py-1.5 px-3 mc-code mc-faint">${esc(o.id)}</td>
            <td class="py-1.5 px-2 mc-code" style="color:var(--mc-blue-soft)">${esc(o.kind)}</td>
            <td class="py-1.5 px-2 mc-code">${esc(o.content)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

export function renderStack(snapshot) {
  if (!snapshot) return '<div class="p-4 text-xs mc-faint">اضغط "الخطوة التالية" لبدء التتبّع.</div>';
  const stack = snapshot.stack || [];
  if (!stack.length) return '<div class="p-4 text-xs mc-faint">لا توجد دوال قيد التنفيذ حالياً — السجل يمتلئ أثناء الاستدعاء.</div>';
  return `
    <div class="p-3 space-y-1.5">
      <div class="text-[11px] mc-faint mb-2">عمق الاستدعاء الحالي: <span class="font-bold mc-emerald">${stack.length}</span></div>
      ${stack.map((f, i) => `
        <div class="rounded-lg border px-3 py-2" style="border-color:var(--mc-border);background:var(--mc-panel-2)">
          <div class="flex items-center gap-2">
            <span class="mc-chip" style="font-size:10px">#${i + 1}</span>
            <span class="mc-code text-[12px] font-bold" style="color:var(--mc-blue-soft)">${esc(f.name)}(${f.params.map((p) => p.name + ' = ' + p.value).join(', ')})</span>
          </div>
        </div>`).join('')}
    </div>`;
}

export function renderOutput(lines) {
  if (!lines || !lines.length) {
    return '<div class="p-4 text-xs mc-faint">لم يُطبع أي شيء بعد. المخرجات ستظهر هنا لحظة بلحظة.</div>';
  }
  return lines.map((l) => `<div class="mc-code text-xs py-0.5 px-3 whitespace-pre-wrap" style="color:var(--mc-emerald-soft)">${esc(l)}</div>`).join('');
}
