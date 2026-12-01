import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

export const BIAN_SCIENCE_FINAL_BLUEPRINT = Object.freeze({
  id: 'bian-science-final-s1-2026',
  profileSlug: 'bian', subjectId: 'science', semester: '1',
  title: 'Science Final Exam S1',
  subtitle: 'Grade 2 · Semester 1 · 2026/2027',
  durationMinutes: 60, targetQuestions: 44,
  topicTargets: Object.freeze({
  "Staying Alive, Health and Medicine": 4,
  "Food and Diet": 5,
  "Keeping Food Safe": 3,
  "Animals and Their Offspring": 2,
  "Food Chains": 5,
  "Materials and Their Properties": 12,
  "Habitats and Microhabitats": 5,
  "Adaptations": 5,
  "Plants and Their Needs": 2,
  "Recycling": 1
}),
  difficultyTargets: Object.freeze({ mudah: 30, sedang: 14 }),
  typeTargets: Object.freeze({ 'multiple-choice': 36, text: 8 }),
  visualTarget: 26,
});

export function getBianScienceFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== BIAN_SCIENCE_FINAL_BLUEPRINT.id)
    throw new HttpError(404, 'EXAM_BLUEPRINT_NOT_FOUND', 'Final Assessment Science belum tersedia untuk blueprint ini.');
  return BIAN_SCIENCE_FINAL_BLUEPRINT;
}

function matchesCounts(items, targets, key) {
  const counts = new Map();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) || 0) + 1);
  return counts.size === Object.keys(targets).length &&
    Object.entries(targets).every(([name, count]) => counts.get(name) === count);
}

export function selectBianScienceFinalQuestions(questions, blueprint = BIAN_SCIENCE_FINAL_BLUEPRINT) {
  const groups = [[], [], []];
  for (const q of questions) {
    const m = /^BIAN-G2-SCI-FINAL-(\d{3})$/.exec(String(q.id || ''));
    const n = m ? Number(m[1]) : 0;
    if (String(q.semester) !== '1' || n < 1 || n > 132) continue;
    groups[Math.floor((n - 1) / 44)].push(q);
  }
  const valid = groups.filter(g => g.length === blueprint.targetQuestions &&
    new Set(g.map(q => q.id)).size === blueprint.targetQuestions &&
    matchesCounts(g, blueprint.topicTargets, q => q.topic) &&
    matchesCounts(g, blueprint.difficultyTargets, q => String(q.difficulty).toLowerCase()) &&
    matchesCounts(g, blueprint.typeTargets, q => q.type) &&
    g.filter(q => Boolean(String(q.imageUrl || '').trim())).length === blueprint.visualTarget);
  if (!valid.length) throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', 'Bank Science Final belum memiliki varian 44 soal yang lengkap.');
  return randomizeChoicePositions(shuffleQuestions(shuffleQuestions(valid)[0]));
}
