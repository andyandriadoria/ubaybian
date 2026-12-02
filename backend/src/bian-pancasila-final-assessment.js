import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

export const BIAN_PANCASILA_FINAL_BLUEPRINT = Object.freeze({
  id: 'bian-pancasila-final-s1-2026',
  profileSlug: 'bian', subjectId: 'pancasila', semester: '1',
  title: 'Pancasila Final Exam S1', subtitle: 'Grade 2 · Semester 1 · 2026/2027',
  durationMinutes: 60, targetQuestions: 30,
  topicTargets: Object.freeze({
  "Aturan di Lingkungan Keluarga": 4,
  "Lambang, Simbol, dan Bunyi Pancasila": 7,
  "Penerapan Nilai Pancasila": 4,
  "Tokoh Perumus Pancasila": 4,
  "Identitas Diri, Hobi, dan Ciri Fisik": 3,
  "Menghargai Keberagaman": 3,
  "Agama dan Tempat Ibadah": 5
}),
  typeTargets: Object.freeze({'multiple-choice':20,text:6,'open-response':4}),
  difficultyTargets: Object.freeze({mudah:18,sedang:9,sulit:3}),
});
export function getBianPancasilaFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== BIAN_PANCASILA_FINAL_BLUEPRINT.id)
    throw new HttpError(404,'EXAM_BLUEPRINT_NOT_FOUND','Final Pancasila belum tersedia untuk blueprint ini.');
  return BIAN_PANCASILA_FINAL_BLUEPRINT;
}
function matches(items, targets, key) {
  const counts = new Map();
  for (const q of items) counts.set(key(q),(counts.get(key(q))||0)+1);
  return counts.size === Object.keys(targets).length && Object.entries(targets).every(([k,n])=>counts.get(k)===n);
}
export function selectBianPancasilaFinalQuestions(questions,b=BIAN_PANCASILA_FINAL_BLUEPRINT) {
  const forms = [[],[],[]];
  for (const q of questions) {
    const m = /^BIAN-G2-PAN-FINAL-(\d{3})$/.exec(String(q.id||''));
    const n = m ? Number(m[1]) : 0;
    if (String(q.semester)!=='1'||n<1||n>90) continue;
    forms[Math.floor((n-1)/30)].push(q);
  }
  const valid=forms.filter(g=>g.length===b.targetQuestions &&
    new Set(g.map(q=>q.id)).size===b.targetQuestions &&
    matches(g,b.topicTargets,q=>q.topic) &&
    matches(g,b.typeTargets,q=>q.type) &&
    matches(g,b.difficultyTargets,q=>String(q.difficulty).toLowerCase()) &&
    g.filter(q=>q.imageUrl).length>=8 &&
    g.every(q=>!q.stimulusId));
  if (!valid.length) throw new HttpError(422,'EXAM_BLUEPRINT_INCOMPLETE','Bank Pancasila Final belum memiliki varian 30 soal yang lengkap.');
  return randomizeChoicePositions(shuffleQuestions(shuffleQuestions(valid)[0]));
}
