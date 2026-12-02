import { HttpError } from './http.js';
import { randomizeChoicePositions, shuffleQuestions } from './questions.js';

export const BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT = Object.freeze({
  id: 'bian-bahasa-indonesia-final-s1-2026',
  profileSlug: 'bian', subjectId: 'bahasa-indonesia', semester: '1',
  title: 'Bahasa Indonesia Final Exam S1',
  subtitle: 'Grade 2 · Semester 1 · 2026/2027',
  durationMinutes: 60, targetQuestions: 30,
  topicTargets: Object.freeze({
  "Pemahaman Isi Teks": 3,
  "Makna Kosakata": 1,
  "Pesan Cerita": 1,
  "Kalimat Perintah": 3,
  "Kata Depan di dan Awalan di-": 4,
  "Kata Tanya": 4,
  "Huruf Kapital dan Tanda Baca": 3,
  "Kalimat Aktif dan Pasif": 3,
  "Antonim": 1,
  "Latar dan Judul Cerita": 3,
  "Menulis Kalimat Berdasarkan Gambar": 3,
  "Kalimat Berpola SPO": 1
}),
  typeTargets: Object.freeze({ 'multiple-choice': 20, text: 5, 'open-response': 5 }),
  difficultyTargets: Object.freeze({ mudah: 18, sedang: 9, sulit: 3 }),
});
export function getBianBahasaIndonesiaFinalBlueprint(requestedId = '') {
  if (requestedId && requestedId !== BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT.id)
    throw new HttpError(404, 'EXAM_BLUEPRINT_NOT_FOUND', 'Final Bahasa Indonesia belum tersedia untuk blueprint ini.');
  return BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT;
}
function countsMatch(items, targets, key) {
  const counts = new Map();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) || 0) + 1);
  return counts.size === Object.keys(targets).length && Object.entries(targets).every(([k,n]) => counts.get(k) === n);
}
function blocks(items) {
  const result = new Map();
  for (const item of items) {
    const key = item.stimulusId ? 'stimulus:' + item.stimulusId : 'question:' + item.id;
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(item);
  }
  return [...result.values()].map(g => g.sort((a,b) => a.stimulusOrder-b.stimulusOrder));
}
export function selectBianBahasaIndonesiaFinalQuestions(questions, b = BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT) {
  const forms = [[],[],[]];
  for (const q of questions) {
    const m = /^BIAN-G2-BI-FINAL-(\d{3})$/.exec(String(q.id || ''));
    const n = m ? Number(m[1]) : 0;
    if (String(q.semester) !== '1' || n < 1 || n > 90) continue;
    forms[Math.floor((n-1)/30)].push(q);
  }
  const valid = forms.filter(g => {
    if (g.length !== b.targetQuestions || new Set(g.map(q=>q.id)).size !== b.targetQuestions ||
        !countsMatch(g,b.topicTargets,q=>q.topic) ||
        !countsMatch(g,b.typeTargets,q=>q.type) ||
        !countsMatch(g,b.difficultyTargets,q=>String(q.difficulty).toLowerCase())) return false;
    const shared = blocks(g).filter(block=>block[0].stimulusId);
    return shared.length === 3 &&
      shared.map(block=>block.length).sort((a,b)=>a-b).join(',') === '3,3,5' &&
      shared.every(block=>block.every((q,i)=>q.stimulusOrder===i+1 && q.stimulus)) &&
      g.filter(q=>q.topic==='Menulis Kalimat Berdasarkan Gambar').every(q=>q.type==='open-response' && q.stimulus?.imageUrl);
  });
  if (!valid.length) throw new HttpError(422,'EXAM_BLUEPRINT_INCOMPLETE','Bank Bahasa Indonesia Final belum memiliki varian 30 soal yang lengkap.');
  return randomizeChoicePositions(shuffleQuestions(blocks(shuffleQuestions(valid)[0])).flat());
}
