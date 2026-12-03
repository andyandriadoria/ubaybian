import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssessmentDefinition } from '../src/assessment/registry.js';
import { selectAssessmentQuestions } from '../src/assessment/selectors.js';

const counts = {
  "Final S1 — BPUPK dan Perannya|mudah|multiple-choice": 1,
  "Final S1 — BPUPK dan Perannya|mudah|text": 2,
  "Final S1 — BPUPK dan Perannya|sedang|multiple-choice": 4,
  "Final S1 — BPUPK dan Perannya|sulit|multiple-choice": 3,
  "Final S1 — Tokoh dan Usulan Dasar Negara|mudah|multiple-choice": 3,
  "Final S1 — Tokoh dan Usulan Dasar Negara|sedang|text": 2,
  "Final S1 — Tokoh dan Usulan Dasar Negara|sedang|multiple-choice": 3,
  "Final S1 — Tokoh dan Usulan Dasar Negara|sulit|multiple-choice": 2,
  "Final S1 — Nilai dan Sila Pancasila|mudah|multiple-choice": 3,
  "Final S1 — Nilai dan Sila Pancasila|sedang|multiple-choice": 6,
  "Final S1 — Nilai dan Sila Pancasila|sedang|text": 1,
  "Final S1 — Nilai dan Sila Pancasila|sulit|multiple-choice": 4,
  "Final S1 — Nilai dan Sila Pancasila|mudah|text": 1,
  "Final S1 — Pengertian, Jenis dan Fungsi Norma|mudah|text": 2,
  "Final S1 — Pengertian, Jenis dan Fungsi Norma|mudah|multiple-choice": 1,
  "Final S1 — Pengertian, Jenis dan Fungsi Norma|sedang|multiple-choice": 4,
  "Final S1 — Pengertian, Jenis dan Fungsi Norma|sulit|multiple-choice": 3,
  "Final S1 — Penerapan dan Pelanggaran Norma|mudah|text": 1,
  "Final S1 — Penerapan dan Pelanggaran Norma|mudah|multiple-choice": 1,
  "Final S1 — Penerapan dan Pelanggaran Norma|sedang|multiple-choice": 5,
  "Final S1 — Penerapan dan Pelanggaran Norma|sulit|multiple-choice": 3,
  "Final S1 — Bhinneka Tunggal Ika|mudah|text": 2,
  "Final S1 — Bhinneka Tunggal Ika|mudah|multiple-choice": 1,
  "Final S1 — Bhinneka Tunggal Ika|sedang|multiple-choice": 3,
  "Final S1 — Bhinneka Tunggal Ika|sulit|multiple-choice": 2,
  "Final S1 — Suku, Budaya dan Faktor Keberagaman|mudah|multiple-choice": 3,
  "Final S1 — Suku, Budaya dan Faktor Keberagaman|sedang|text": 2,
  "Final S1 — Suku, Budaya dan Faktor Keberagaman|sedang|multiple-choice": 2,
  "Final S1 — Suku, Budaya dan Faktor Keberagaman|sulit|multiple-choice": 3,
  "Final S1 — Toleransi dan Persatuan|mudah|text": 1,
  "Final S1 — Toleransi dan Persatuan|sedang|multiple-choice": 3,
  "Final S1 — Toleransi dan Persatuan|sedang|text": 1,
  "Final S1 — Toleransi dan Persatuan|sulit|multiple-choice": 2,
  "Final S1 — Unsur Negara|mudah|text": 2,
  "Final S1 — Unsur Negara|mudah|multiple-choice": 1,
  "Final S1 — Unsur Negara|sedang|multiple-choice": 5,
  "Final S1 — Unsur Negara|sulit|multiple-choice": 2,
  "Final S1 — Wilayah dan Bentuk NKRI|mudah|multiple-choice": 2,
  "Final S1 — Wilayah dan Bentuk NKRI|mudah|text": 1,
  "Final S1 — Wilayah dan Bentuk NKRI|sedang|multiple-choice": 4,
  "Final S1 — Wilayah dan Bentuk NKRI|sulit|multiple-choice": 3
};
function makeBank() {
  let id = 121;
  return Object.entries(counts).flatMap(([key, n]) => {
    const [topic,difficulty,type] = key.split('|');
    return Array.from({length:n}, () => ({
      id:'UBAID-G7-PANC-'+String(id++).padStart(4,'0'), topic, difficulty, type, semester:'1',
      answerKey:type==='text'?'answer':'A',
      choices:type==='text'?[]:['A','B','C','D'].map(id=>({id,text:'Option '+id,imageUrl:''})),
    }));
  });
}
test('Ubay Pancasila Final maintains topic, difficulty and type quotas', () => {
  const {definition,blueprint}=resolveAssessmentDefinition('ubay','pancasila','ubay-pancasila-final-s1-2026');
  const bank=makeBank();
  assert.equal(bank.length,100);
  const expectedTopics={"Final S1 — BPUPK dan Perannya":3,"Final S1 — Tokoh dan Usulan Dasar Negara":3,"Final S1 — Nilai dan Sila Pancasila":4,"Final S1 — Pengertian, Jenis dan Fungsi Norma":3,"Final S1 — Penerapan dan Pelanggaran Norma":3,"Final S1 — Bhinneka Tunggal Ika":2,"Final S1 — Suku, Budaya dan Faktor Keberagaman":3,"Final S1 — Toleransi dan Persatuan":2,"Final S1 — Unsur Negara":3,"Final S1 — Wilayah dan Bentuk NKRI":4};
  for(let i=0;i<30;i++){
    const selected=selectAssessmentQuestions([...bank,{...bank[0],id:'UBAID-G7-PANC-0001'},{...bank[0],id:'BIAN-G2-PANC-0121'}],definition,blueprint);
    assert.equal(selected.length,30);
    assert.equal(new Set(selected.map(q=>q.id)).size,30);
    assert.ok(selected.every(q=>bank.some(b=>b.id===q.id)));
    const tally=(key)=>selected.reduce((a,q)=>(a[q[key]]=(a[q[key]]||0)+1,a),{});
    assert.deepEqual(tally('topic'),expectedTopics);
    assert.deepEqual(tally('difficulty'),{mudah:8,sedang:15,sulit:7});
    assert.deepEqual(tally('type'),{'multiple-choice':24,text:6});
  }
  assert.throws(()=>selectAssessmentQuestions(bank.filter(q=>q.type!=='text'),definition,blueprint),e=>e.code==='EXAM_BLUEPRINT_INCOMPLETE');
});
