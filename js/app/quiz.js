// js/app/quiz.js — الاختبار السريع لكل درس
import { esc } from './ui.js';

export function renderQuiz(lesson, host) {
  const questions = lesson.quiz || [];
  const answers = new Array(questions.length).fill(null);
  const state = window.__mantiqStore?.state?.quiz?.[lesson.id] || { score: 0, total: questions.length };

  host.innerHTML = `
    <div class="max-w-3xl mx-auto w-full space-y-4">
      <div class="rounded-xl p-4 border" style="background:var(--mc-panel-2); border-color:var(--mc-border)">
        <div class="text-sm font-bold mc-text">اختبر فهمك — ${questions.length} أسئلة</div>
        <div class="text-[11.5px] mc-faint mt-1">اختر الإجابة، ثم اضغط "تحقّق". تُحفظ نتيجتك في جهازك.</div>
      </div>
      <div id="quizList" class="space-y-3"></div>
      <div class="flex flex-wrap items-center gap-2">
        <button id="quizCheck" class="mc-btn mc-btn-primary">تحقّق من الإجابات</button>
        <button id="quizReset" class="mc-btn">إعادة المحاولة</button>
        <span id="quizMsg" class="text-xs font-semibold"></span>
      </div>
    </div>`;

  const listHost = host.querySelector('#quizList');

  function paint() {
    listHost.innerHTML = questions.map((q, qi) => `
      <div class="rounded-xl mc-panel border mc-border p-4">
        <div class="flex items-start gap-2.5">
          <span class="shrink-0 w-6 h-6 rounded-lg grid place-items-center text-[11px] font-bold" style="background:rgba(59,130,246,.14);color:var(--mc-blue-soft)">${qi + 1}</span>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-bold mc-text leading-relaxed">${esc(q.q)}</div>
            <div class="mt-2.5 space-y-1.5">
              ${q.options.map((opt, oi) => `
                <button class="quiz-opt w-full text-right rounded-lg px-3 py-2 text-[12.5px] border transition-colors flex items-center gap-2"
                        data-q="${qi}" data-o="${oi}"
                        style="${answers[qi] === oi ? 'background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.45);color:var(--mc-emerald-soft)' : 'background:var(--mc-panel-2);border-color:var(--mc-border);color:var(--mc-text)'}">
                  <span class="shrink-0 w-4 h-4 rounded-full border grid place-items-center text-[9px]"
                        style="${answers[qi] === oi ? 'background:var(--mc-emerald);border-color:var(--mc-emerald);color:#04121F' : 'border-color:var(--mc-border);color:var(--mc-faint)'}">${answers[qi] === oi ? '✓' : ''}</span>
                  <span class="flex-1">${esc(opt)}</span>
                </button>`).join('')}
            </div>
            <div class="quiz-why hidden mt-2 text-[11.5px] mc-muted leading-relaxed rounded-lg px-3 py-2" style="background:var(--mc-panel-2);border:1px solid var(--mc-border)">${esc(q.why || '')}</div>
          </div>
        </div>
      </div>`).join('');

    listHost.querySelectorAll('.quiz-opt').forEach((b) => {
      b.addEventListener('click', () => {
        answers[Number(b.dataset.q)] = Number(b.dataset.o);
        paint();
      });
    });
  }

  paint();

  host.querySelector('#quizReset').addEventListener('click', () => {
    answers.fill(null);
    paint();
    host.querySelector('#quizMsg').textContent = '';
    listHost.querySelectorAll('.quiz-why').forEach((x) => x.classList.add('hidden'));
  });

  host.querySelector('#quizCheck').addEventListener('click', () => {
    const unanswered = answers.filter((a) => a === null).length;
    const msg = host.querySelector('#quizMsg');
    if (unanswered) {
      msg.textContent = 'أجب عن جميع الأسئلة أولاً.';
      msg.style.color = 'var(--mc-amber)';
      return;
    }
    let score = 0;
    questions.forEach((q, qi) => {
      const right = answers[qi] === q.answer;
      if (right) score++;
      const whyEl = listHost.querySelectorAll('.quiz-why')[qi];
      if (whyEl) {
        whyEl.classList.remove('hidden');
        whyEl.style.borderColor = right ? 'rgba(16,185,129,.45)' : 'rgba(244,63,94,.4)';
        whyEl.innerHTML = '<b style="color:' + (right ? 'var(--mc-emerald)' : 'var(--mc-rose)') + '">' + (right ? 'إجابة صحيحة. ' : 'الإجابة الصحيحة: ' + esc(q.options[q.answer]) + '. ') + '</b>' + esc(q.why || '');
      }
    });
    msg.textContent = 'نتيجتك: ' + score + ' من ' + questions.length;
    msg.style.color = score === questions.length ? 'var(--mc-emerald)' : 'var(--mc-amber)';
    window.__mantiqStore?.patch({ quiz: { ...window.__mantiqStore.state.quiz, [lesson.id]: { score, total: questions.length } } });
    window.dispatchEvent(new CustomEvent('mc:progress'));
  });
}
