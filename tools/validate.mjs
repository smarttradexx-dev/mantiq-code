// tools/validate.mjs — يتحقق من بنية الدروس ومن تنفيذ أكوادها باللغتين
import { readFileSync } from 'node:fs';
import { runToEnd } from '../js/core/interpreter.js';

const file = process.argv[2];
let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error('❌ فشل تحليل JSON: ' + e.message);
  process.exit(1);
}

const lessons = Array.isArray(data) ? data : (data.lessons || []);
let errors = 0;
let warnings = 0;

const req = (obj, key, where) => {
  if (obj[key] === undefined || obj[key] === null || obj[key] === '') {
    console.error('❌ ' + where + ': الحقل "' + key + '" مفقود');
    errors++;
    return false;
  }
  return true;
};

for (const L of lessons) {
  const id = L.id || '(بدون id)';
  console.log('— فحص الدرس ' + id);
  ['id','title','subtitle','unitId','order','objectives','story','code','breakdown','examTrap','puzzle','quiz'].forEach(k => req(L, k, id));

  if (Array.isArray(L.objectives) && L.objectives.length < 3) { console.warn('⚠️  ' + id + ': أهداف أقل من 3'); warnings++; }
  if (L.story && !L.story.problem) { console.error('❌ ' + id + ': story.problem مفقود'); errors++; }
  if (L.story && !L.story.hook) { console.error('❌ ' + id + ': story.hook مفقود'); errors++; }

  for (const lang of ['python', 'javascript']) {
    const code = (L.code && L.code[lang]) || [];
    if (!Array.isArray(code) || code.length < 5) { console.error('❌ ' + id + '/' + lang + ': الكود قصير أو غير صالح'); errors++; continue; }
    if (!code.every(l => typeof l === 'string')) { console.error('❌ ' + id + '/' + lang + ': كل سطر يجب أن يكون نصاً'); errors++; continue; }
    const src = code.join('\n');
    let res;
    try { res = runToEnd(src, lang); }
    catch (e) { res = { ok: false, error: 'خطأ نحوي: ' + e.message, steps: 0 }; }
    if (!res.ok) {
      console.error('❌ ' + id + '/' + lang + ': فشل التنفيذ → ' + res.error);
      errors++;
    } else {
      console.log('   ✓ ' + lang + ' (' + res.steps + ' خطوة، ' + res.output.length + ' سطر مخرجات)');
    }
    const bd = (L.breakdown && L.breakdown[lang]) || [];
    if (!Array.isArray(bd) || bd.length < 4) { console.error('❌ ' + id + '/' + lang + ': شرح سطري غير كافٍ (' + bd.length + ')'); errors++; }
    for (const b of bd) {
      if (typeof b.line !== 'number' || b.line < 1 || b.line > code.length) { console.error('❌ ' + id + '/' + lang + ': رقم سطر شرح خارج النطاق: ' + b.line); errors++; }
      if (!b.why || b.why.length < 20) { console.error('❌ ' + id + '/' + lang + ': شرح ضعيف للسطر ' + b.line); errors++; }
    }
  }

  if (!L.examTrap || !Array.isArray(L.examTrap.items) || L.examTrap.items.length < 2) { console.error('❌ ' + id + ': فخ الامتحان يحتاج بندين على الأقل'); errors++; }
  if (!L.puzzle || !L.puzzle.type) { console.error('❌ ' + id + ': puzzle.type مفقود'); errors++; }
  else if (L.puzzle.type === 'reorder' && (!Array.isArray(L.puzzle.lines) || L.puzzle.lines.length < 4)) { console.error('❌ ' + id + ': puzzle.lines ناقص'); errors++; }
  else if (L.puzzle.type === 'blanks') {
    if (!Array.isArray(L.puzzle.blanks) || L.puzzle.blanks.length < 1) { console.error('❌ ' + id + ': puzzle.blanks ناقص'); errors++; }
    else for (const b of L.puzzle.blanks) {
      if (!Array.isArray(b.options) || b.options.length < 2) { console.error('❌ ' + id + ': خيارات ناقصة'); errors++; }
      if (typeof b.answer !== 'number' || b.answer < 0 || b.answer >= b.options.length) { console.error('❌ ' + id + ': فهرس الإجابة غير صالح'); errors++; }
    }
  }
  if (!Array.isArray(L.quiz) || L.quiz.length < 2) { console.error('❌ ' + id + ': quiz يحتاج سؤالين على الأقل'); errors++; }
  else for (const q of L.quiz) {
    if (!Array.isArray(q.options) || q.options.length < 3) { console.error('❌ ' + id + ': خيارات السؤال ناقصة'); errors++; }
    if (typeof q.answer !== 'number' || q.answer < 0 || q.answer >= q.options.length) { console.error('❌ ' + id + ': فهرس إجابة السؤال غير صالح'); errors++; }
  }
}

console.log('\n' + (errors ? '❌ أخطاء: ' + errors + ' | تحذيرات: ' + warnings : '✅ كل شيء سليم' + (warnings ? ' | تحذيرات: ' + warnings : '')));
process.exit(errors ? 1 : 0);
