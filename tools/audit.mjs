// tools/audit.mjs — تدقيق شامل للمنهج: مطابقة مخرجات اللغتين + سلامة البنية
import { readFileSync } from 'node:fs';
import { runToEnd } from '../js/core/interpreter.js';

const file = process.argv[2] || 'data/lessons.json';
const data = JSON.parse(readFileSync(file, 'utf8'));
const lessons = data.lessons || [];
let errors = 0, warns = 0, info = 0;

const ids = new Set();
const norm = (arr) => arr.map((x) => String(x).trim().replace(/\s+/g, ' ')).join('\n');

for (const L of lessons) {
  const tag = L.id || '(بلا id)';
  if (ids.has(L.id)) { console.error('❌ ' + tag + ': معرّف مكرر'); errors++; }
  ids.add(L.id);

  const py = (L.code?.python || []).join('\n');
  const js = (L.code?.javascript || []).join('\n');
  const rpy = runToEnd(py, 'python');
  const rjs = runToEnd(js, 'javascript');

  if (!rpy.ok) { console.error('❌ ' + tag + ' [python]: ' + rpy.error); errors++; }
  if (!rjs.ok) { console.error('❌ ' + tag + ' [javascript]: ' + rjs.error); errors++; }
  if (rpy.ok && rjs.ok) {
    const same = norm(rpy.output) === norm(rjs.output);
    if (!same) {
      console.error('❌ ' + tag + ': مخرجات اللغتين مختلفة');
      console.error('   python:    ' + JSON.stringify(rpy.output));
      console.error('   javascript:' + JSON.stringify(rjs.output));
      errors++;
    } else {
      info++;
    }
    if (!rpy.output.length) { console.warn('⚠️  ' + tag + ': لا مخرجات في أي من اللغتين'); warns++; }
  }

  // الشرح السطري
  for (const lang of ['python', 'javascript']) {
    const code = L.code?.[lang] || [];
    const bd = L.breakdown?.[lang] || [];
    if (bd.length < 5) { console.error('❌ ' + tag + '/' + lang + ': الشرح السطري قصير (' + bd.length + ')'); errors++; }
    const seen = new Set();
    for (const b of bd) {
      if (b.line < 1 || b.line > code.length) { console.error('❌ ' + tag + '/' + lang + ': سطر شرح خارج النطاق ' + b.line); errors++; }
      if (seen.has(b.line)) { console.warn('⚠️  ' + tag + '/' + lang + ': تكرار شرح السطر ' + b.line); warns++; }
      seen.add(b.line);
      if (!b.why || b.why.length < 40) { console.error('❌ ' + tag + '/' + lang + ': شرح ضعيف للسطر ' + b.line); errors++; }
    }
  }

  // الفخاخ والاختبار والتحدي
  const trap = L.examTrap?.items || [];
  if (trap.length < 2) { console.error('❌ ' + tag + ': فخاخ أقل من اثنين'); errors++; }
  for (const it of trap) {
    if (!it.wrong || !it.right || !it.why) { console.error('❌ ' + tag + ': فخ ناقص الحقول'); errors++; }
    if (it.wrong === it.right) { console.warn('⚠️  ' + tag + ': خطأ وصواب متطابقان في الفخ'); warns++; }
  }
  const quiz = L.quiz || [];
  if (quiz.length < 2) { console.error('❌ ' + tag + ': أسئلة أقل من اثنين'); errors++; }
  for (const q of quiz) {
    if (!Array.isArray(q.options) || q.options.length < 3) { console.error('❌ ' + tag + ': خيارات غير كافية'); errors++; }
    if (typeof q.answer !== 'number' || q.answer < 0 || q.answer >= q.options.length) { console.error('❌ ' + tag + ': فهرس إجابة غير صالح'); errors++; }
    if (!q.why) { console.warn('⚠️  ' + tag + ': سؤال بلا شرح'); warns++; }
  }
  const p = L.puzzle || {};
  if (p.type === 'reorder') {
    if (!Array.isArray(p.lines) || p.lines.length < 4) { console.error('❌ ' + tag + ': أسطر إعادة الترتيب ناقصة'); errors++; }
    const dup = (p.lines || []).length !== new Set(p.lines || []).size;
    if (dup) { console.log('ℹ️  ' + tag + ': يوجد سطر مكرّر في التحدي (يُقبل أي ترتيب متكافئ)'); info++; }
  } else if (p.type === 'blanks') {
    for (const b of p.blanks || []) {
      if (typeof b.answer !== 'number' || !b.options[b.answer]) { console.error('❌ ' + tag + ': إجابة فراغ غير صالحة'); errors++; }
    }
  } else { console.error('❌ ' + tag + ': نوع تحدٍ غير معروف'); errors++; }

  // completeness
  for (const k of ['title','subtitle','duration','objectives','story','keyTerms']) {
    if (!L[k] || (Array.isArray(L[k]) && !L[k].length)) { console.error('❌ ' + tag + ': الحقل ' + k + ' ناقص'); errors++; }
  }
  if (!L.story?.hook || !L.story?.problem) { console.error('❌ ' + tag + ': القصة المنطقية ناقصة'); errors++; }
  const pyLines = (L.code?.python || []).length, jsLines = (L.code?.javascript || []).length;
  if (pyLines < 8 || jsLines < 8) { console.error('❌ ' + tag + ': الكود قصير جداً (' + pyLines + '/' + jsLines + ')'); errors++; }
}

// تغطية الوحدات
const expectedUnits = 5, expectedLessons = 15;
if (data.units?.length !== expectedUnits) { console.error('❌ عدد الوحدات ' + data.units?.length + ' بدل ' + expectedUnits); errors++; }
if (lessons.length !== expectedLessons) { console.error('❌ عدد الدروس ' + lessons.length + ' بدل ' + expectedLessons); errors++; }
for (const u of data.units || []) {
  if (!u.lessons?.length) { console.error('❌ الوحدة ' + u.id + ' بلا دروس'); errors++; }
}

console.log('\n' + (errors ? '❌ تدقيق: ' + errors + ' خطأ، ' + warns + ' تحذير' : '✅ التدقيق نظيف — ' + warns + ' تحذير'));
console.log('   دروس متطابقة المخرجات بين اللغتين: ' + info + ' / ' + lessons.length);
process.exit(errors ? 1 : 0);
