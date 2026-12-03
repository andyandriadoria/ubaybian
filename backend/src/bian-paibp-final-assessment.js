import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

export const BIAN_PAIBP_FINAL_BLUEPRINT = Object.freeze({
  id: 'bian-paibp-final-s1-2026',
  profileSlug: 'bian', subjectId: 'paibp', semester: '1',
  title: 'PAIBP Final Exam S1', subtitle: 'Grade 2 · Semester 1 · 2026/2027',
  durationMinutes: 60, targetQuestions: 30,
  topicTargets: Object.freeze({
  "Identitas Surah Al-Falaq": 4,
  "Bacaan dan Urutan Ayat Al-Falaq": 4,
  "Makna dan Pesan Surah Al-Falaq": 5,
  "Identitas Surah Al-Kausar": 4,
  "Bacaan dan Urutan Ayat Al-Kausar": 4,
  "Makna dan Pesan Surah Al-Kausar": 5,
  "Adab Membaca Al-Qur'an": 4
}),
  typeTargets: Object.freeze({'multiple-choice':20,text:6,'open-response':4}),
  difficultyTargets: Object.freeze({mudah:18,sedang:9,sulit:3}),
});
export function getBianPaibpFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== BIAN_PAIBP_FINAL_BLUEPRINT.id)
    throw new HttpError(404,'EXAM_BLUEPRINT_NOT_FOUND','Final PAIBP belum tersedia untuk blueprint ini.');
  return BIAN_PAIBP_FINAL_BLUEPRINT;
}
function matches(items, targets, key) {
  const counts = new Map();
  for (const q of items) counts.set(key(q),(counts.get(key(q))||0)+1);
  return counts.size === Object.keys(targets).length && Object.entries(targets).every(([k,n])=>counts.get(k)===n);
}
export function selectBianPaibpFinalQuestions(questions,b=BIAN_PAIBP_FINAL_BLUEPRINT) {
  const forms = [[],[],[]];
  for (const q of questions) {
    const m = /^BIAN-G2-PAIBP-FINAL-(\d{3})$/.exec(String(q.id||''));
    const n = m ? Number(m[1]) : 0;
    if (String(q.semester)!=='1'||n<1||n>90) continue;
    forms[Math.floor((n-1)/30)].push(q);
  }
  const valid = forms.filter(g=>g.length===b.targetQuestions &&
    new Set(g.map(q=>q.id)).size===b.targetQuestions &&
    matches(g,b.topicTargets,q=>q.topic) &&
    matches(g,b.typeTargets,q=>q.type) &&
    matches(g,b.difficultyTargets,q=>String(q.difficulty).toLowerCase()) &&
    g.every(q=>!q.stimulusId));
  if (!valid.length) throw new HttpError(422,'EXAM_BLUEPRINT_INCOMPLETE','Bank PAIBP Final belum memiliki varian 30 soal yang lengkap.');
  return randomizeChoicePositions(shuffleQuestions(shuffleQuestions(valid)[0]));
}
