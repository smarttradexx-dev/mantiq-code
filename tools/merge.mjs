// tools/merge.mjs — يدمج ملفات الوحدات في data/lessons.json
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const UNITS = [
  { id: 'u1', title: 'بناء التفكير المنطقي والمتغيرات', icon: '🧠', subtitle: 'أنواع البيانات، التحويل الضمني والصريح، العمليات المنطقية' },
  { id: 'u2', title: 'اتخاذ القرار والشروط المتداخلة', icon: '🧭', subtitle: 'If/Else، الجداول المنطقية، == مقابل ===' },
  { id: 'u3', title: 'الحلقات التكرارية وتتبع العدادات', icon: '🔁', subtitle: 'For/While، الحلقات المتداخلة، رسم الأنماط، Break/Continue' },
  { id: 'u4', title: 'هياكل البيانات الأساسية', icon: '🗂️', subtitle: 'القوائم، التقطيع، المراجع في الذاكرة، القواميس والكائنات' },
  { id: 'u5', title: 'الدوال والخوارزميات الجامعية الشهيرة', icon: '🧬', subtitle: 'النطاق، الاستدعاء الذاتي، البحث الخطي والثنائي، الفرز الفقاعي' }
];

const dir = 'data';
const files = readdirSync(dir).filter((f) => /^unit-\d+\.json$/.test(f)).sort();
if (!files.length) {
  console.error('لا توجد ملفات وحدات في data/');
  process.exit(1);
}

const lessons = [];
const units = [];

for (const u of UNITS) {
  const file = `${dir}/unit-${u.id.slice(1)}.json`;
  if (!existsSync(file)) {
    console.error('⚠️  الملف مفقود: ' + file);
    continue;
  }
  const arr = JSON.parse(readFileSync(file, 'utf8'));
  const sorted = [...arr].sort((a, b) => (a.order || 0) - (b.order || 0));
  sorted.forEach((l, i) => {
    if (l.unitId !== Number(u.id.slice(1))) l.unitId = Number(u.id.slice(1));
    if (!l.order) l.order = i + 1;
    l.unitTitle = u.title;
    lessons.push(l);
  });
  units.push({ ...u, lessons: sorted.map((l) => l.id) });
}

const out = {
  meta: {
    title: 'مَنطِق كود',
    latin: 'MantiqCode',
    tagline: 'افهم منطق البرمجة… لا تحفظه',
    version: '1.0.0',
    updated: new Date().toISOString().slice(0, 10)
  },
  units,
  lessons
};

writeFileSync('data/lessons.json', JSON.stringify(out, null, 2), 'utf8');
console.log('✅ data/lessons.json — وحدات: ' + units.length + ' | دروس: ' + lessons.length);
