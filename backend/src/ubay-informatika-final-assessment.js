import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

const slots = Object.freeze([
  {
    "topic": "Final S1 — Konsep Berpikir Komputasional",
    "difficulty": "mudah",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Konsep Berpikir Komputasional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Dekomposisi",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Dekomposisi",
    "difficulty": "sedang",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Pengenalan Pola",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Pengenalan Pola",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Abstraksi",
    "difficulty": "sedang",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Abstraksi",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Algoritma",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Algoritma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Algoritma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Debugging",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 2
  },
  {
    "topic": "Final S1 — Debugging",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Scratch Interface",
    "difficulty": "mudah",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Scratch Interface",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Scratch Interface",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Scratch Coordinates",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Scratch Coordinates",
    "difficulty": "sedang",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Sequence",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Sequence",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Looping",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Looping",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Looping",
    "difficulty": "sedang",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Looping",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Looping",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Conditional",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Conditional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 — Conditional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 — Conditional",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  }
].map(Object.freeze));
const topicTargets = Object.freeze(slots.reduce((out, s) => {
  out[s.topic] = (out[s.topic] || 0) + s.count;
  return out;
}, {}));
export const UBAY_INFORMATIKA_FINAL_BLUEPRINT = Object.freeze({
  id: 'ubay-informatika-final-s1-2026',
  profileSlug: 'ubay', subjectId: 'informatika', semester: '1',
  title: 'Informatika Final Exam S1',
  subtitle: 'Grade 7 · Semester 1 · 2026/2027',
  durationMinutes: 90, targetQuestions: 30, visualTarget: 9,
  topicTargets, slots,
  difficultyTargets: Object.freeze({ mudah: 8, sedang: 15, sulit: 7 }),
  typeTargets: Object.freeze({ 'multiple-choice': 24, text: 6 }),
});

export function getUbayInformatikaFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== UBAY_INFORMATIKA_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, 'EXAM_BLUEPRINT_NOT_FOUND', 'Blueprint Informatika Final belum tersedia.');
  }
  return UBAY_INFORMATIKA_FINAL_BLUEPRINT;
}

export function selectUbayInformatikaFinalQuestions(questions, blueprint = UBAY_INFORMATIKA_FINAL_BLUEPRINT) {
  const eligible = [...new Map(questions.filter(q => String(q.semester) === '1'
    && Object.hasOwn(blueprint.topicTargets, q.topic)
    && ['multiple-choice', 'text'].includes(q.type)
    && /^UBAID-G7-INF-\d{4}$/.test(String(q.id))
    && Number(String(q.id).slice(-4)) >= 121
    && Number(String(q.id).slice(-4)) <= 220
  ).map(q => [q.id, q])).values()];
  const selected = [];
  for (const s of blueprint.slots) {
    const pool = eligible.filter(q => q.topic === s.topic
      && String(q.difficulty).trim().toLowerCase() === s.difficulty && q.type === s.type && Boolean(String(q.imageUrl || '').trim()) === s.visual);
    if (pool.length < s.count) {
      throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', `Informatika Final: ${s.topic}/${s.difficulty}/${s.type} membutuhkan ${s.count} soal, tersedia ${pool.length}.`);
    }
    selected.push(...shuffleQuestions(pool).slice(0, s.count));
  }
  if (selected.length !== blueprint.targetQuestions || new Set(selected.map(q => q.id)).size !== selected.length) {
    throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', 'Jumlah atau keunikan soal Informatika Final tidak sesuai blueprint.');
  }
  return randomizeChoicePositions(shuffleQuestions(selected));
}
