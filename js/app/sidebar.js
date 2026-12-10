// js/app/sidebar.js — القائمة الجانبية (المسار التعليمي)
import { esc } from './ui.js';

export function renderSidebar(curriculum, activeId, onNavigate) {
  const host = document.getElementById('unitList');
  const completed = window.__mantiqStore?.state?.completed || {};
  const expanded = new Set(
    Object.keys(JSON.parse(localStorage.getItem('mantiqcode.openUnits') || '[]'))
  );

  host.innerHTML = curriculum.units.map((u, ui) => {
    const done = u.lessonList.filter((l) => completed[l.id]).length;
    const isOpen = expanded.has(u.id) || u.lessonList.some((l) => l.id === activeId);
    const lessons = u.lessonList.map((l, li) => {
      const isDone = Boolean(completed[l.id]);
      const isActive = l.id === activeId;
      return `
        <button data-lesson="${esc(l.id)}" class="w-full text-right group flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors ${isActive ? 'is-active' : 'hover:bg-brand/5'}"
          style="${isActive ? 'background:rgba(16,185,129,.12); border:1px solid rgba(16,185,129,.28)' : 'border:1px solid transparent'}">
          <span class="mt-0.5 shrink-0 w-5 h-5 rounded-md grid place-items-center text-[10px] font-bold"
                style="${isDone ? 'background:linear-gradient(135deg,#10B981,#3B82F6);color:#04121F' : 'background:var(--mc-panel-2);color:var(--mc-faint);border:1px solid var(--mc-border)'}">
            ${isDone ? '✓' : li + 1}
          </span>
          <span class="min-w-0">
            <span class="block text-[12.5px] font-semibold leading-snug ${isActive ? 'mc-emerald' : 'mc-text'}">${esc(l.title)}</span>
            <span class="block text-[10.5px] mc-faint truncate">${esc(l.subtitle || '')}</span>
          </span>
        </button>`;
    }).join('');

    return `
      <div class="rounded-xl overflow-hidden" data-unit="${esc(u.id)}">
        <button data-unit-toggle="${esc(u.id)}" class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg mc-panel-2 border mc-border hover:border-brand-soft transition-colors text-right">
          <span class="w-7 h-7 rounded-lg grid place-items-center text-sm shrink-0" style="background:linear-gradient(135deg,rgba(16,185,129,.18),rgba(59,130,246,.18))">${u.icon || '📘'}</span>
          <span class="flex-1 min-w-0 unit-text">
            <span class="block text-[12.5px] font-bold mc-text truncate">${esc(u.title)}</span>
            <span class="block text-[10px] mc-faint">${done} من ${u.lessonList.length} مكتمل</span>
          </span>
          <span class="text-[10px] mc-faint">${isOpen ? '▲' : '▼'}</span>
        </button>
        <div class="unit-lessons mt-1 space-y-1 ${isOpen ? '' : 'hidden'}" data-unit-body="${esc(u.id)}">
          ${lessons}
        </div>
      </div>`;
  }).join('');

  host.querySelectorAll('[data-unit-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.unitToggle;
      const body = host.querySelector('[data-unit-body="' + id + '"]');
      const open = !body.classList.contains('hidden');
      body.classList.toggle('hidden', open);
      const list = JSON.parse(localStorage.getItem('mantiqcode.openUnits') || '[]');
      const next = open ? list.filter((x) => x !== id) : [...new Set([...list, id])];
      localStorage.setItem('mantiqcode.openUnits', JSON.stringify(next));
    });
  });

  host.querySelectorAll('[data-lesson]').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate(btn.dataset.lesson));
  });
}

export function setupSearch(onNavigate) {
  const input = document.getElementById('lessonSearch');
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    document.querySelectorAll('#unitList [data-lesson]').forEach((btn) => {
      const text = btn.textContent.toLowerCase();
      const match = !q || text.includes(q);
      btn.classList.toggle('hidden', !match);
    });
    document.querySelectorAll('#unitList [data-unit]').forEach((unit) => {
      const any = unit.querySelectorAll('[data-lesson]:not(.hidden)').length;
      unit.classList.toggle('hidden', Boolean(q) && any === 0);
      if (q && any > 0) unit.querySelector('[data-unit-body]')?.classList.remove('hidden');
    });
  });
}
