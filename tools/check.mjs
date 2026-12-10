// tools/check.mjs — فحص آلي لكود الدروس
import { createTracer, runToEnd } from '../js/core/interpreter.js';
import { readFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
if (args.length) {
  const src = readFileSync(args[0], 'utf8');
  for (const lang of ['python', 'javascript']) {
    const r = runToEnd(src, lang);
    console.log('--- ' + lang + ' ---', r.ok ? 'OK' : 'FAIL: ' + r.error);
    console.log((r.output || []).join('\n'));
  }
} else {
  const py = `
score = 85
if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
else:
    grade = "C"
print("الدرجة:", score, "والتقدير:", grade)

numbers = [4, 8, 15, 16, 23, 42]
total = 0
for n in numbers:
    total += n
print("المجموع:", total)
print("متوسط:", total / len(numbers))

i = 0
while i < 3:
    print("عداد", i)
    i += 1

def greet(name, greeting="أهلاً"):
    return greeting + " " + name

print(greet("سارة"))
print(f"القيمة: {total}")
student = {"name": "أحمد", "grade": 92}
print(student["name"], student["grade"])
for key in student:
    print(key)
`;

  const js = `
const score = 85;
let grade;
if (score >= 90) {
  grade = "A";
} else if (score >= 80) {
  grade = "B";
} else {
  grade = "C";
}
console.log("الدرجة:", score, "والتقدير:", grade);

const numbers = [4, 8, 15, 16, 23, 42];
let total = 0;
for (let i = 0; i < numbers.length; i++) {
  total += numbers[i];
}
console.log("المجموع:", total);
console.log("متوسط:", total / numbers.length);

let i = 0;
while (i < 3) {
  console.log("عداد", i);
  i++;
}

function greet(name, greeting = "أهلاً") {
  return greeting + " " + name;
}
console.log(greet("سارة"));
console.log(\`القيمة: \${total}\`);

const student = { name: "أحمد", grade: 92 };
console.log(student.name, student.grade);
for (const key of Object.keys(student)) {
  console.log(key);
}
`;

  for (const [lang, src] of [['python', py], ['javascript', js]]) {
    const r = runToEnd(src, lang);
    console.log('=== ' + lang + ' === ' + (r.ok ? 'OK (' + r.steps + ' خطوة)' : 'FAIL: ' + r.error));
    console.log((r.output || []).join('\n'));
  }
}
