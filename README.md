# مَنطِق كود — MantiqCode

> منصة تعليمية تفاعلية لطلاب علوم الحاسوب: **افهم منطق البرمجة… لا تحفظه**.
> واجهة عربية RTL متقنية، مقارنة مباشرة بين Python و JavaScript، ومتبّع ذاكرة حيّ خطوة بخطوة.

[![Static](https://img.shields.io/badge/build-static%20(no%20build%20step)-10B981)](https://pages.cloudflare.com/)
[![License](https://img.shields.io/badge/license-MIT-3B82F6)](./LICENSE)

---

## ✨ ما الذي تقدّمه المنصة؟

| الميزة | الوصف |
|---|---|
| 🧠 شرح منطقي لا وصفي | كل درس يبدأ بـ"القصة المنطقية" للمشكلة، ثم يشرح **لماذا** كُتب كل سطر — لا مجرد ترجمة |
| 🧪 متبّع ذاكرة خطوة بخطوة | تظليل السطر الحالي + جدول حيّ للمتغيّرات + جدول عناوين الذاكرة (Heap) للقوائم والقواميس |
| ⚖️ مقارنة مزدوجة | كود Python و JavaScript جنباً إلى جنب في لوحة واحدة مع تبديل فوري |
| 🪤 فخ الامتحان الجامعي | 2–4 أخطاء شائعة في كل درس، مع سبب الخطأ ولماذا الصواب هو المعتمد |
| 🧩 مختبر إعادة بناء المنطق | تحدٍّ سحب وإفلات (أو اختيار على الجوال) لإعادة بناء تدفّق البرنامج |
| ✅ اختبار سريع | أسئلة اختيار من متعدد مع شرح لكل إجابة |
| 🧪 مساحة الكود الحر | تشغيل كود بايثون حقيقي عبر Pyodide، وجافاسكربت في إطار معزول (sandbox) |
| 🏅 تقدّم محفوظ | نسبة إتمام وشارات إنجاز محفوظة في `LocalStorage` |

---

## 🗂️ بنية المشروع

```
.
├── index.html              # هيكل الواجهة (RTL) — كل المسارات نسبية (./)
├── assets/
│   ├── logo.svg            # شعار المنصة (أقواس < /> + شرارة منطقية بتدرّج زمردي/أزرق)
│   └── favicon.svg         # أيقونة التبويب
├── css/
│   └── app.css             # أنماط مخصّصة فوق Tailwind (RTL، المحرر، التتبّع)
├── data/
│   └── lessons.json        # المنهج الكامل: 5 وحدات × 3 دروس (15 درساً)
├── js/
│   ├── main.js             # الإقلاع، التوجيه (hash router)، الثيم، التقدّم
│   ├── core/               # محرّك المفسّر (بلا اعتماديات)
│   │   ├── lexer.js        # مُحلِّل لغوي مشترك (Python / JavaScript)
│   │   ├── parser.js       # مُحلِّل نحوي → شجرة تجريدية (AST)
│   │   └── interpreter.js  # مُفسِّر تعليمي يولّد خطوات التنفيذ + لقطات الذاكرة
│   └── app/
│       ├── store.js        # الحالة + LocalStorage
│       ├── data.js         # تحميل المنهج
│       ├── ui.js           # أدوات الواجهة + تلوين الصياغة
│       ├── sidebar.js      # المسار التعليمي
│       ├── lesson.js       # عرض الدرس (3 لوحات + تبويبات)
│       ├── tracer.js       # متبّع الذاكرة
│       ├── puzzle.js       # مختبر إعادة بناء المنطق
│       ├── quiz.js         # الاختبار السريع
│       └── sandbox.js      # مساحة الكود الحر (Pyodide + iframe معزول)
├── tools/                  # أدوات تطوير (لا تُنشر)
│   ├── merge.mjs           # دمج data/unit-N.json → data/lessons.json
│   ├── validate.mjs        # فحص آلي للبنية وتنفيذ كل أكواد الدروس
│   ├── check.mjs           # تشغيل ملف كود quickly باللغتين
│   ├── shot.py             # لقطات شاشة عبر Playwright
│   └── SPEC.md             # مواصفة كتابة المحتوى +Subset المدعوم
└── _headers                # ترويسات Cloudflare Pages
```

---

## 🚀 التشغيل محلياً

المشروع **تطبيق ويب ثابت بالكامل** بلا أي خطوة بناء. تحتاج فقط خادماً محلياً بسيطاً (لأن `fetch` لا يعمل مع `file://`):

```bash
git clone https://github.com/<your-user>/mantiq-code.git
cd mantiq-code
python3 -m http.server 8000
# ثم افتح: http://localhost:8000
```

أو بـ Node:

```bash
npx serve .
```

---

## ☁️ النشر على Cloudflare Pages

### 1) ارفع المشروع إلى GitHub

```bash
git init
git add .
git commit -m "إطلاق مَنطِق كود v1.0"
git branch -M main
git remote add origin https://github.com/<your-user>/mantiq-code.git
git push -u origin main
```

### 2) اربط المستودع في Cloudflare Pages

1. افتح <https://dash.cloudflare.com> → **Workers & Pages** → **Create application** → **Pages**.
2. اربط حساب GitHub واختر مستودع `mantiq-code`.
3. إعدادات البناء (Build settings):
   - **Framework preset:** `None`
   - **Build command:** `` *(اتركها فارغة — لا توجد خطوة بناء)* ``
   - **Build output directory:** `.` *(أو `dist` إن نسخت الملفات يدوياً)*
4. اضغط **Save and Deploy**. خلال ثوانٍ becomes الموقع متاحاً على `https://<project>.pages.dev`.

### 3) بديل عبر سطر الأوامر

```bash
npm i -g wrangler
wrangler pages project create mantiq-code
wrangler pages deploy . --project-name mantiq-code --branch main
```

> **ملاحظة:** لا حاجة لأي إعداد إضافي. جميع المسارات في المشروع نسبية (`./`) فيعمل الموقع من أي نطاق وكل نداءات `fetch` نسبية.

---

## 🧩 موتور التتبّع الذاتي (Mini-Interpreter)

لتشغيل متبّع الذاكرة خطوة بخطوة **دون أي خدمة خارجية**، تتضمن المنصة مُفسِّراً تعليمياً صغيراً مكتوباً بـ Vanilla JavaScript:

* **المُحلِّل اللغوي** (`js/core/lexer.js`): يدعم المسافة البادئة في Python والأقواس المعقوفة في JavaScript، النصوص، الأرقام، `f-strings`، والقوالب النصية.
* **المُحلِّل النحوي** (`js/core/parser.js`): شجرة تجريدية موحّدة للغتين.
* **المُفسِّر** (`js/core/interpreter.js`): مولّد `generator` ينفّذ جملة تلو الأخرى، وعند كل خطوة يلتقط **لقطة كاملة للذاكرة**: النطاقات، قيم المتغيّرات وأنواعها، وعناوين الكائنات في الـ Heap.

### المجموعة المدعومة (Python)

`int` `float` `str` `bool` `None` · القوائم · القواميس · `if/elif/else` · `while` · `for … in range(...)` · `for … in list` · `break`/`continue` · `def` مع قيم افتراضية · `return` · `f-strings` · التقطيع `a[1:4]` `a[::2]` `a[::-1]` · الدوال المدمجة `print len str int float bool abs round min max sum range` · طرق النص والقائمة والقاموس.

### المجموعة المدعومة (JavaScript)

`const`/`let`/`var` · `++`/`--` · المصفوفات والكائنات · `if/else if/else` · `while` · `for(;;)` · `for…of` · `break`/`continue` · `function` · القوالب النصية `\`\${x}\`` · `console.log` · `Math.*` · `Number/String/parseInt/parseFloat` · `Object.keys` · `Array.isArray` · `.push .pop .join .slice .indexOf .includes .sort .reverse .concat` · طرق النص.

> أي بنية خارج هذه المجموعة تُرفض برسالة خطأ واضحة داخل اللوحة بدل أن تنهار المنصة. لإضافة بنية جديدة: عدّل `js/core/parser.js` (التحليل) ثم `js/core/interpreter.js` (التنفيذ).

---

## ✍️ تحرير المحتوى

المحتوى في `data/lessons.json` (مصدر واحد). كل درس يحتوي:

```jsonc
{
  "id": "u1-l1", "unitId": 1, "order": 1,
  "title": "…", "subtitle": "…", "duration": 25,
  "objectives": ["…"],
  "story": { "hook": "…", "problem": "…", "realLife": "…", "visual": "…" },
  "code": { "python": ["سطر", "…"], "javascript": ["سطر", "…"] },
  "breakdown": {
    "python":    [{ "line": 3, "why": "لماذا كُتب هذا السطر؟" }],
    "javascript":[{ "line": 3, "why": "…" }]
  },
  "examTrap": { "title": "…", "items": [{ "wrong": "…", "right": "…", "why": "…" }] },
  "puzzle": { "type": "reorder", "instruction": "…", "lines": ["…"] },
  "quiz": [{ "q": "…", "options": ["…"], "answer": 0, "why": "…" }],
  "keyTerms": [{ "term": "…", "definition": "…" }]
}
```

### أدوات الجودة

```bash
node tools/validate.mjs data/lessons.json   # يفحص كل درس وينفّذ أكواده باللغتين
node tools/merge.mjs                        # يدمج data/unit-N.json في lessons.json
python3 tools/shot.py                       # لقطات شاشة للتحقق البصري
```

**قاعدة ذهبية: كل سطر في `code.*` هو سطر واحد. أرقام `breakdown.line` تشير إلى فهرس السطر داخل المصفوفة نفسها (يبدأ العدّ من 1).

---

## 🎨 الهوية البصرية

| | |
|---|---|
| الشعار | أقواس `< />` تحيط بشرارة/عقل منطقي بتدرّج **زمردي → أزرق كهربائي** |
| الخطوط | **Cairo** و **IBM Plex Sans Arabic** للنصوص · **JetBrains Mono** للأكواد |
| الوضع الافتراضي | ليلي (Deep Slate) · متاح تبديل نهاري/ليلي محفوظ في `LocalStorage` |
| لوحة الألوان | `#0B1220` خلفية · `#111B2E` لوحات · `#10B981` زمردي · `#3B82F6` أزرق كهربائي |

---

## 📄 الترخيص

MIT — استخدم المنصة، عدّلها، وانشرها بحرّية. (أضف ملف `LICENSE` إن أردت.)

> **تنبيه:** نصائح المحتوى والمحتوى العلمي من إعداد تحريري لأغراض تعليمية؛ راجعها مع组成员 соответствуюين من هيئة التدريس قبل الاعتماد الرسمي.
