import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

const quotas = Object.freeze({
  'Plant Adaptations': Object.freeze({ mudah: 2, sedang: 3, sulit: 1 }),
  'Muscles & Joints': Object.freeze({ mudah: 2, sedang: 3, sulit: 1 }),
  'Food Chains & Webs': Object.freeze({ mudah: 1, sedang: 3, sulit: 2 }),
  'Matter & Pressure': Object.freeze({ mudah: 2, sedang: 3, sulit: 2 }),
  'Energy': Object.freeze({ mudah: 1, sedang: 3, sulit: 1 }),
});

export const UBAY_SCIENCE_FINAL_BLUEPRINT = Object.freeze({
  id: 'ubay-science-final-s1-2026',
  profileSlug: 'ubay', subjectId: 'science', semester: '1',
  title: 'Science Final Exam S1',
  subtitle: 'Grade 7 · Semester 1 · 2026/2027',
  durationMinutes: 120, targetQuestions: 30, visualTarget: 7,
  topicTargets: Object.freeze(Object.fromEntries(Object.entries(quotas).map(([topic, mix]) => [topic, Object.values(mix).reduce((a,b) => a+b, 0)]))),
  topicDifficultyTargets: quotas,
});

export function getUbayScienceFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== UBAY_SCIENCE_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, 'EXAM_BLUEPRINT_NOT_FOUND', 'Science Final Assessment belum tersedia untuk blueprint ini.');
  }
  return UBAY_SCIENCE_FINAL_BLUEPRINT;
}

export function selectUbayScienceFinalQuestions(questions, blueprint = UBAY_SCIENCE_FINAL_BLUEPRINT) {
  const eligible = [...new Map(questions.filter(q => String(q.semester) === '1'
    && ['multiple-choice', 'text', 'image-choice'].includes(q.type)
    && Object.hasOwn(blueprint.topicTargets, q.topic)
    && /^UBAID-G7-SCI-\\d{4}$/.test(String(q.id))
    && Number(String(q.id).slice(-4)) >= 121
    && Number(String(q.id).slice(-4)) <= 220
  ).map(q => [q.id, q])).values()];
  const selected = [];
  for (const [topic, mix] of Object.entries(blueprint.topicDifficultyTargets)) {
    for (const [difficulty, count] of Object.entries(mix)) {
      const pool = eligible.filter(q => q.topic === topic && String(q.difficulty).trim().toLowerCase() === difficulty);
      if (pool.length < count) {
        throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', `Science Final: ${topic}/${difficulty} membutuhkan ${count} soal, tersedia ${pool.length}.`);
      }
      selected.push(...shuffleQuestions(pool).slice(0,count));
    }
  }
  if (selected.length !== blueprint.targetQuestions) {
    throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', 'Jumlah soal Science Final tidak sesuai blueprint.');
  }
  // Prefer at least seven visual questions when the bank contains enough eligible
  // images. Replace within identical topic/difficulty quotas, never changing the mix.
  // The text of these questions is also independently answerable if an image fails.
  const visual = q => Boolean(String(q.imageUrl || '').trim());
  let visualCount = selected.filter(visual).length;
  const used = new Set(selected.map(q => q.id));
  const target = blueprint.visualTarget || 0;
  for (const index of shuffleQuestions(selected.map((_,i)=>i))) {
    if (visualCount >= target) break;
    const current = selected[index];
    if (visual(current)) continue;
    const replacement = shuffleQuestions(eligible.filter(q => visual(q) && !used.has(q.id)
      && q.topic === current.topic
      && String(q.difficulty).trim().toLowerCase() === String(current.difficulty).trim().toLowerCase()))[0];
    if (!replacement) continue;
    used.delete(current.id);
    used.add(replacement.id);
    selected[index] = replacement;
    visualCount++;
  }
  return randomizeChoicePositions(shuffleQuestions(selected));
}
