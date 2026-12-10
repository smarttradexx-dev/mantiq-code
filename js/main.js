// js/main.js — نقطة انطلاق التطبيق
import { store, completedCount, progressPercent } from './app/store.js';
import { loadCurriculum, firstLessonId } from './app/data.js';
import { renderSidebar, setupSearch } from './app/sidebar.js';
import { renderLessonView } from './app/lesson.js';
import { renderSandbox } from './app/sandbox.js';
import { toast } from './app/ui.js';

window.__mantiqStore = store;

let curriculum = null;
let currentLessonId = null;

// ---------- الثيم ----------
function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  const moon = document.getElementById('iconMoon');
  const sun = document.getElementById('iconSun');
  if (moon && sun) {
    moon.classList.toggle('hidden', theme === 'light');
    sun.classList.toggle('hidden', theme !== 'light');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1220' : '#F1F5F9');
}

// ---------- التقدم ----------
function updateProgress() {
  if (!curriculum) return;
  const total = curriculum.total;
  const done = completedCount();
  const pct = progressPercent(total);
  const bar = document.getElementById('progressBar');
  const top = document.getElementById('progressTop');
  const label = document.getElementById('progressLabel');
  const side = document.getElementById('sidebarCompleted');
  const sideBar = document.getElementById('sidebarProgress');
  if (bar) bar.style.width = pct + '%';
  if (top) top.style.width = pct + '%';
  if (label) { label.textContent = pct + '%'; label.setAttribute('dir', 'ltr'); }
  if (side) side.textContent = done + ' من ' + total;
  if (sideBar) sideBar.style.width = pct + '%';
  renderBadges(done, total);
}

function renderBadges(done, total) {
  const host = document.getElementById('badgeRow');
  if (!host) return;
  const badges = [
    { label: 'المبتدئ', test: done >= 1, icon: '🌱' },
    { label: 'المخطّط', test: done >= 3, icon: '🧭' },
    { label: 'المحلّل', test: done >= 7, icon: '🔍' },
    { label: 'الخبير', test: done >= 12, icon: '🧠' },
    { label: 'المُتقن', test: done >= total, icon: '🏆' }
  ];
  host.innerHTML = badges.map((b) => `
    <span class="mc-chip" title="${b.label}" style="${b.test ? 'background:linear-gradient(135deg,rgba(16,185,129,.2),rgba(59,130,246,.2));border-color:rgba(16,185,129,.4);color:var(--mc-emerald-soft)' : 'opacity:.4'}">${b.icon}</span>`).join('');
}

// ---------- التوجيه ----------
function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [view, id] = hash.split('/');
  if (view === 'sandbox') return { view: 'sandbox' };
  if (view === 'lesson' && id) return { view: 'lesson', id };
  return { view: 'lesson', id: currentLessonId || store.get('lastLesson') };
}

function navigate(lessonId) {
  location.hash = '#/lesson/' + lessonId;
}

function showView(view) {
  document.getElementById('viewLesson').classList.toggle('hidden', view !== 'lesson');
  document.getElementById('viewSandbox').classList.toggle('hidden', view !== 'sandbox');
  document.getElementById('viewSandbox').classList.toggle('flex', view === 'sandbox');
}

async function route() {
  if (!curriculum) return;
  const r = parseRoute();

  if (r.view === 'sandbox') {
    showView('sandbox');
    renderSandbox();
    return;
  }

  const id = r.id && curriculum.byId.has(r.id) ? r.id : (firstLessonId(curriculum) || curriculum.lessons[0]?.id);
  showView('lesson');
  if (id === currentLessonId) { renderSidebar(curriculum, currentLessonId, navigate); return; }
  currentLessonId = id;
  const lesson = curriculum.byId.get(id);
  if (!lesson) return;
  renderLessonView(curriculum, lesson, { navigate });
  renderSidebar(curriculum, currentLessonId, navigate);
  window.scrollTo({ top: 0 });
}

// ---------- الإقلاع ----------
async function boot() {
  applyTheme(store.get('theme') || 'dark');

  try {
    curriculum = await loadCurriculum();
  } catch (e) {
    document.getElementById('boot').innerHTML =
      '<div class="text-center px-6"><div class="text-3xl mb-3">⚠️</div><div class="font-bold mb-2">تعذّر تحميل بيانات المنهج</div><div class="text-xs mc-faint">' + e.message + '</div></div>';
    return;
  }

  const unitCount = document.getElementById('unitCount');
  if (unitCount) unitCount.textContent = curriculum.units.length + ' وحدات';

  // اختيار اللغة
  document.querySelectorAll('[data-lang]').forEach((b) => {
    b.addEventListener('click', () => {
      store.set('langMode', b.dataset.lang);
      syncLangButtons(b.dataset.lang);
      if (currentLessonId) {
        const lesson = curriculum.byId.get(currentLessonId);
        if (lesson) renderLessonView(curriculum, lesson, { navigate });
      }
      toast('تم تبديل لغة العرض إلى ' + (b.dataset.lang === 'compare' ? 'المقارنة المزدوجة' : b.dataset.lang), 'info', 1800);
    });
  });
  syncLangButtons(store.get('langMode') || 'python');

  // الثيم
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const next = store.get('theme') === 'dark' ? 'light' : 'dark';
    store.set('theme', next);
    applyTheme(next);
  });

  // القائمة على الجوال
  document.getElementById('sidebarToggle')?.addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    const open = sb.classList.contains('mc-open');
    if (!open) {
      sb.classList.add('mc-open', 'fixed', 'z-50', 'top-[58px]', 'right-0', 'bottom-0', 'shadow-2xl');
      sb.classList.remove('hidden');
      sb.style.display = 'flex';
      document.getElementById('sidebarToggle').innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    } else {
      sb.classList.remove('mc-open', 'fixed', 'z-50', 'top-[58px]', 'right-0', 'bottom-0', 'shadow-2xl');
      sb.style.display = '';
      document.getElementById('sidebarToggle').innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
    }
  });

  document.getElementById('sidebarCollapse')?.addEventListener('click', () => {
    const on = document.body.classList.toggle('sb-collapsed');
    localStorage.setItem('mantiqcode.sidebarCollapsed', on ? '1' : '0');
  });
  if (localStorage.getItem('mantiqcode.sidebarCollapsed') === '1') document.body.classList.add('sb-collapsed');

  window.addEventListener('hashchange', route);
  window.addEventListener('mc:progress', updateProgress);
  store.subscribe((key) => { if (key === 'completed') { updateProgress(); renderSidebar(curriculum, currentLessonId, navigate); } });

  setupSearch(navigate);
  updateProgress();

  if (!location.hash) {
    const first = store.get('lastLesson') || firstLessonId(curriculum);
    location.hash = '#/lesson/' + first;
  }
  await route();

  const boot = document.getElementById('boot');
  boot.style.opacity = '0';
  boot.style.transition = 'opacity .4s ease';
  setTimeout(() => boot.remove(), 420);
}

function syncLangButtons(mode) {
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === mode));
}

boot();
