// js/app/data.js — تحميل بيانات المنهج
let cache = null;

export async function loadCurriculum() {
  if (cache) return cache;
  const res = await fetch('./data/lessons.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('تعذّر تحميل بيانات المنهج (' + res.status + ')');
  const raw = await res.json();
  const lessons = raw.lessons || [];
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const units = (raw.units || []).map((u) => ({
    ...u,
    lessonList: (u.lessons || []).map((id) => byId.get(id)).filter(Boolean)
  }));
  cache = { meta: raw.meta || {}, units, lessons, byId, total: lessons.length };
  return cache;
}

export function lessonById(curriculum, id) {
  return curriculum.byId.get(id) || null;
}

export function firstLessonId(curriculum) {
  return curriculum.units[0]?.lessonList?.[0]?.id || null;
}

export function nextLesson(curriculum, id) {
  const flat = curriculum.units.flatMap((u) => u.lessonList);
  const i = flat.findIndex((l) => l.id === id);
  return i >= 0 && i < flat.length - 1 ? flat[i + 1] : null;
}

export function prevLesson(curriculum, id) {
  const flat = curriculum.units.flatMap((u) => u.lessonList);
  const i = flat.findIndex((l) => l.id === id);
  return i > 0 ? flat[i - 1] : null;
}
