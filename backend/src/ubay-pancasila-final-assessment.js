import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

const slots = Object.freeze([
  {
    "topic": "Final S1 — BPUPK dan Perannya",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — BPUPK dan Perannya",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — BPUPK dan Perannya",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Tokoh dan Usulan Dasar Negara",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Tokoh dan Usulan Dasar Negara",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Tokoh dan Usulan Dasar Negara",
    "difficulty": "sedang",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — Nilai dan Sila Pancasila",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Nilai dan Sila Pancasila",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 — Nilai dan Sila Pancasila",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Penerapan dan Pelanggaran Norma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 — Penerapan dan Pelanggaran Norma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Bhinneka Tunggal Ika",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — Bhinneka Tunggal Ika",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "sedang",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Toleransi dan Persatuan",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Toleransi dan Persatuan",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Unsur Negara",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 — Unsur Negara",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 — Wilayah dan Bentuk NKRI",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 — Wilayah dan Bentuk NKRI",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 — Wilayah dan Bentuk NKRI",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  }
].map(Object.freeze));
const topicTargets = Object.freeze(slots.reduce((out, s) => {
  out[s.topic] = (out[s.topic] || 0) + s.count;
  return out;
}, {}));
export const UBAY_PANCASILA_FINAL_BLUEPRINT = Object.freeze({
  id: 'ubay-pancasila-final-s1-2026',
  profileSlug: 'ubay', subjectId: 'pancasila', semester: '1',
  title: 'Pancasila Final Exam S1',
  subtitle: 'Grade 7 · Semester 1 · 2026/2027',
  durationMinutes: 90, targetQuestions: 30,
  topicTargets, slots,
  difficultyTargets: Object.freeze({ mudah: 8, sedang: 15, sulit: 7 }),
  typeTargets: Object.freeze({ 'multiple-choice': 24, text: 6 }),
});

export function getUbayPancasilaFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== UBAY_PANCASILA_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, 'EXAM_BLUEPRINT_NOT_FOUND', 'Blueprint Pancasila Final belum tersedia.');
  }
  return UBAY_PANCASILA_FINAL_BLUEPRINT;
}

export function selectUbayPancasilaFinalQuestions(questions, blueprint = UBAY_PANCASILA_FINAL_BLUEPRINT) {
  const eligible = [...new Map(questions.filter(q => String(q.semester) === '1'
    && Object.hasOwn(blueprint.topicTargets, q.topic)
    && ['multiple-choice', 'text'].includes(q.type)
    && /^UBAID-G7-PANC-\d{4}$/.test(String(q.id))
    && Number(String(q.id).slice(-4)) >= 121
    && Number(String(q.id).slice(-4)) <= 220
  ).map(q => [q.id, q])).values()];
  const selected = [];
  for (const s of blueprint.slots) {
    const pool = eligible.filter(q => q.topic === s.topic
      && String(q.difficulty).trim().toLowerCase() === s.difficulty && q.type === s.type);
    if (pool.length < s.count) {
      throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', `Pancasila Final: ${s.topic}/${s.difficulty}/${s.type} membutuhkan ${s.count} soal, tersedia ${pool.length}.`);
    }
    selected.push(...shuffleQuestions(pool).slice(0, s.count));
  }
  if (selected.length !== blueprint.targetQuestions || new Set(selected.map(q => q.id)).size !== selected.length) {
    throw new HttpError(422, 'EXAM_BLUEPRINT_INCOMPLETE', 'Jumlah atau keunikan soal Pancasila Final tidak sesuai blueprint.');
  }
  return randomizeChoicePositions(shuffleQuestions(selected));
}
