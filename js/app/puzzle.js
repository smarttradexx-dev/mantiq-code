// js/app/puzzle.js — مختبر إعادة بناء المنطق (سحب وإفلات + اختيار)
import { esc } from './ui.js';

function shuffle(arr, seed = 7) {
  const a = [...arr];
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.every((v, i) => v === arr[i])) [a[0], a[a.length - 1]] = [a[a.length - 1], a[0]];
  return a;
}

export function isValidOrder(student, target) {
  let ti = 0;
  for (const item of student) {
    let found = -1;
    for (let i = ti; i < target.length; i++) {
      if (target[i] === item) { found = i; break; }
    }
    if (found === -1) return false;
    ti = found + 1;
  }
  return true;
}

export function renderPuzzle(lesson, host, onSolved) {
  const p = lesson.puzzle || {};
  const solvedState = window.__mantiqStore?.state?.puzzles?.[lesson.id];

  if (p.type === 'blanks') {
    renderBlanks(p, lesson, host, onSolved, solvedState);
  } else {
    renderReorder(p, lesson, host, onSolved, solvedState);
  }
}

function shell(p, inner) {
  return `
    <div class="space-y-4">
      <div class="flex items-start gap-3 rounded-xl p-3.5 border" style="background:var(--mc-panel-2); border-color:var(--mc-border)">
        <span class="shrink-0 w-8 h-8 rounded-lg grid place-items-center" style="background:rgba(59,130,246,.15);color:var(--mc-blue-soft)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13h-2.5a2.5 2.5 0 1 1 2.5-2.5V13H22v5h-3v-2.5a2.5 2.5 0 1 0-2.5 2.5H19v2.5a2.5 2.5 0 1 1-2.5-2.5H13V18H8v3a2.5 2.5 0 1 1-2.5-2.5V18H2v-5h3.5A2.5 2.5 0 1 1 3 10.5H2V8h5v3.5A2.5 2.5 0 1 0 10 9.5V8h5V5a2.5 2.5 0 1 1 2.5 2.5H20V13Z"/></svg>
        </span>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-bold mc-text">${esc(p.instruction || 'أعد بناء تدفّق البرنامج بالترتيب الصحيح.')}</div>
          <div class="text-[11.5px] mc-faint mt-1">اسحب البطاقات لإعادة الترتيب، أو على الجوال: اضغط بطاقة ثم اضغط الموضع الجديد.</div>
        </div>
      </div>
      ${inner}
    </div>`;
}

function renderReorder(p, lesson, host, onSolved, alreadySolved) {
  const correct = p.lines || [];
  const items = shuffle(correct, lesson.id.length * 13 + correct.length);

  host.innerHTML = shell(p, `
    <div id="puzzleList" class="space-y-2"></div>
    <div class="flex flex-wrap items-center gap-2">
      <button id="puzzleCheck" class="mc-btn mc-btn-primary">تحقّق من الترتيب</button>
      <button id="puzzleReset" class="mc-btn">إعادة خلط</button>
      <span id="puzzleMsg" class="text-xs font-semibold"></span>
    </div>`);

  const listHost = host.querySelector('#puzzleList');
  let selected = null;

  function paint() {
    listHost.innerHTML = items.map((txt, i) => `
      <div class="mc-drag-item rounded-lg px-3 py-2.5 mc-panel-2 border mc-border flex items-center gap-3" draggable="true" data-idx="${i}">
        <span class="text-[10px] mc-faint mc-code">${String(i + 1).padStart(2, '0')}</span>
        <span class="mc-code text-[12.5px] flex-1" style="direction:ltr;text-align:left">${esc(txt)}</span>
        <span class="mc-faint text-[10px]">⠿</span>
      </div>`).join('');
    bind();
  }

  function bind() {
    listHost.querySelectorAll('.mc-drag-item').forEach((el) => {
      el.addEventListener('click', () => {
        const i = Number(el.dataset.idx);
        if (selected === null) {
          selected = i;
          el.classList.add('selected');
        } else if (selected === i) {
          selected = null;
          el.classList.remove('selected');
        } else {
          const tmp = items[selected];
          items[selected] = items[i];
          items[i] = tmp;
          selected = null;
          paint();
        }
      });
      el.addEventListener('dragstart', (e) => {
        el.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', el.dataset.idx);
      });
      el.addEventListener('dragend', () => {
        el.classList.remove('dragging');
        listHost.querySelectorAll('.mc-drag-item').forEach((x) => x.classList.remove('selected'));
      });
      el.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        el.classList.add('selected');
      });
      el.addEventListener('dragleave', () => el.classList.remove('selected'));
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer.getData('text/plain'));
        const to = Number(el.dataset.idx);
        if (Number.isNaN(from) || from === to) return;
        const tmp = items[from];
        items[from] = items[to];
        items[to] = tmp;
        paint();
      });
    });
  }

  paint();

  host.querySelector('#puzzleReset').addEventListener('click', () => {
    const s = shuffle(correct, Math.floor(Math.random() * 100000));
    items.length = 0; items.push(...s);
    selected = null;
    paint();
    host.querySelector('#puzzleMsg').textContent = '';
  });

  host.querySelector('#puzzleCheck').addEventListener('click', () => {
    const msg = host.querySelector('#puzzleMsg');
    const ok = isValidOrder(items, correct);
    listHost.querySelectorAll('.mc-drag-item').forEach((el, i) => {
      el.classList.toggle('correct', ok);
      el.classList.toggle('wrong', !ok);
    });
    if (ok) {
      msg.textContent = 'أحسنت! تدفّق البرنامج صحيح.';
      msg.style.color = 'var(--mc-emerald)';
      onSolved?.(true);
    } else {
      msg.textContent = 'الترتيب غير صحيح بعد — راجع تسلسل التنفيذ وحاول مجدداً.';
      msg.style.color = 'var(--mc-rose)';
    }
  });

  if (alreadySolved) {
    const msg = host.querySelector('#puzzleMsg');
    msg.textContent = '✓ حُلت هذا التحدي سابقاً.';
    msg.style.color = 'var(--mc-emerald)';
  }
}

function renderBlanks(p, lesson, host, onSolved, alreadySolved) {
  const blanks = p.blanks || [];
  const chosen = blanks.map(() => null);

  host.innerHTML = shell(p, `
    <div class="rounded-xl mc-panel-2 border mc-border p-4 mc-code text-[13px] leading-loose" style="direction:ltr;text-align:left" id="blankCode"></div>
    <div id="blankOptions" class="space-y-3"></div>
    <div class="flex flex-wrap items-center gap-2">
      <button id="blankCheck" class="mc-btn mc-btn-primary">تحقّق من الإجابات</button>
      <button id="blankReset" class="mc-btn">مسح الإجابات</button>
      <span id="blankMsg" class="text-xs font-semibold"></span>
    </div>`);

  const codeHost = host.querySelector('#blankCode');
  const optHost = host.querySelector('#blankOptions');

  function paintCode() {
    const b = blanks[0];
    if (!b) { codeHost.innerHTML = '<span class="mc-faint">لا يوجد محتوى.</span>'; return; }
    let html = '<div>' + esc(b.before);
    blanks.forEach((bl, i) => {
      const val = chosen[i] !== null ? bl.options[chosen[i]] : '؟؟؟';
      html += '<span class="inline-block mx-1 px-2 py-0.5 rounded-md font-bold cursor-pointer" data-blank="' + i + '" style="background:' +
        (chosen[i] !== null ? 'rgba(16,185,129,.16);color:var(--mc-emerald-soft);border:1px dashed rgba(16,185,129,.5)' : 'rgba(59,130,246,.14);color:var(--mc-blue-soft);border:1px dashed rgba(59,130,246,.5)') +
        '">' + esc(val) + '</span>';
    });
    html += esc(b.after || '') + '</div>';
    codeHost.innerHTML = html;
    codeHost.querySelectorAll('[data-blank]').forEach((el) => {
      el.addEventListener('click', () => openOptions(Number(el.dataset.blank)));
    });
  }

  let activeBlank = 0;
  function openOptions(i) {
    activeBlank = i;
    const bl = blanks[i];
    optHost.innerHTML = `
      <div class="rounded-xl border mc-border p-3 mc-panel-2">
        <div class="text-xs font-bold mc-muted mb-2">اختر البديل الصحيح للفراغ ${i + 1}:</div>
        <div class="flex flex-wrap gap-2">
          ${bl.options.map((op, oi) => `
            <button class="mc-btn" data-opt="${oi}">${esc(op)}</button>`).join('')}
        </div>
      </div>`;
    optHost.querySelectorAll('[data-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        chosen[activeBlank] = Number(b.dataset.opt);
        paintCode();
        optHost.innerHTML = '';
      });
    });
  }

  paintCode();

  host.querySelector('#blankReset').addEventListener('click', () => {
    chosen.fill(null);
    paintCode();
    host.querySelector('#blankMsg').textContent = '';
  });

  host.querySelector('#blankCheck').addEventListener('click', () => {
    const msg = host.querySelector('#blankMsg');
    const ok = blanks.every((bl, i) => chosen[i] === bl.answer);
    if (ok) {
      msg.textContent = 'ممتاز! منطق البرنامج مكتمل.';
      msg.style.color = 'var(--mc-emerald)';
      onSolved?.(true);
    } else {
      const missing = chosen.filter((c) => c === null).length;
      msg.textContent = missing ? 'ما زالت هناك فراغات غير مملوءة.' : 'إجابة غير صحيحة — راجع الشرط المنطقي في الدرس.';
      msg.style.color = 'var(--mc-rose)';
    }
  });

  if (alreadySolved) {
    const msg = host.querySelector('#blankMsg');
    msg.textContent = '✓ حُلت هذه الفجوات سابقاً.';
    msg.style.color = 'var(--mc-emerald)';
  }
}
