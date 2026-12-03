import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssessmentDefinition } from '../src/assessment/registry.js';
import { selectAssessmentQuestions } from '../src/assessment/selectors.js';

const counts={
  "Final S1 — Konsep Berpikir Komputasional|mudah|text|plain": 1,
  "Final S1 — Konsep Berpikir Komputasional|mudah|multiple-choice|plain": 1,
  "Final S1 — Konsep Berpikir Komputasional|sedang|multiple-choice|plain": 3,
  "Final S1 — Konsep Berpikir Komputasional|sulit|multiple-choice|plain": 1,
  "Final S1 — Dekomposisi|mudah|multiple-choice|plain": 2,
  "Final S1 — Dekomposisi|sedang|text|plain": 2,
  "Final S1 — Dekomposisi|sedang|multiple-choice|plain": 2,
  "Final S1 — Dekomposisi|sulit|multiple-choice|plain": 2,
  "Final S1 — Pengenalan Pola|mudah|multiple-choice|plain": 2,
  "Final S1 — Pengenalan Pola|sedang|multiple-choice|plain": 4,
  "Final S1 — Pengenalan Pola|sulit|multiple-choice|plain": 2,
  "Final S1 — Abstraksi|mudah|multiple-choice|plain": 2,
  "Final S1 — Abstraksi|sedang|text|plain": 2,
  "Final S1 — Abstraksi|sedang|multiple-choice|plain": 2,
  "Final S1 — Abstraksi|sulit|multiple-choice|plain": 2,
  "Final S1 — Algoritma|mudah|multiple-choice|plain": 3,
  "Final S1 — Algoritma|sedang|multiple-choice|plain": 5,
  "Final S1 — Algoritma|sulit|multiple-choice|plain": 4,
  "Final S1 — Debugging|mudah|multiple-choice|plain": 2,
  "Final S1 — Debugging|sedang|multiple-choice|plain": 4,
  "Final S1 — Debugging|sulit|multiple-choice|plain": 2,
  "Final S1 — Scratch Interface|mudah|text|visual": 2,
  "Final S1 — Scratch Interface|mudah|multiple-choice|visual": 1,
  "Final S1 — Scratch Interface|sedang|multiple-choice|visual": 3,
  "Final S1 — Scratch Interface|sedang|multiple-choice|plain": 2,
  "Final S1 — Scratch Interface|sulit|multiple-choice|plain": 2,
  "Final S1 — Scratch Coordinates|mudah|multiple-choice|plain": 1,
  "Final S1 — Scratch Coordinates|mudah|multiple-choice|visual": 1,
  "Final S1 — Scratch Coordinates|sedang|text|visual": 2,
  "Final S1 — Scratch Coordinates|sedang|multiple-choice|visual": 2,
  "Final S1 — Scratch Coordinates|sulit|multiple-choice|plain": 2,
  "Final S1 — Sequence|mudah|multiple-choice|plain": 1,
  "Final S1 — Sequence|mudah|multiple-choice|visual": 1,
  "Final S1 — Sequence|sedang|multiple-choice|visual": 2,
  "Final S1 — Sequence|sedang|multiple-choice|plain": 1,
  "Final S1 — Sequence|sulit|multiple-choice|visual": 2,
  "Final S1 — Sequence|sulit|multiple-choice|plain": 1,
  "Final S1 — Looping|mudah|multiple-choice|visual": 2,
  "Final S1 — Looping|mudah|multiple-choice|plain": 1,
  "Final S1 — Looping|sedang|text|visual": 2,
  "Final S1 — Looping|sedang|multiple-choice|visual": 1,
  "Final S1 — Looping|sedang|multiple-choice|plain": 2,
  "Final S1 — Looping|sulit|multiple-choice|visual": 2,
  "Final S1 — Looping|sulit|multiple-choice|plain": 2,
  "Final S1 — Conditional|mudah|multiple-choice|visual": 1,
  "Final S1 — Conditional|mudah|multiple-choice|plain": 2,
  "Final S1 — Conditional|sedang|multiple-choice|visual": 3,
  "Final S1 — Conditional|sedang|multiple-choice|plain": 2,
  "Final S1 — Conditional|sulit|multiple-choice|visual": 3,
  "Final S1 — Conditional|sulit|multiple-choice|plain": 1
};
function makeBank() {
  let id=121;
  return Object.entries(counts).flatMap(([key,n])=>{
    const [topic,difficulty,type,visual]=key.split('|');
    return Array.from({length:n},()=>({
      id:'UBAID-G7-INF-'+String(id++).padStart(4,'0'),topic,difficulty,type,semester:'1',
      imageUrl:visual==='visual'?'https://example.invalid/schematic.svg':'',
      answerKey:type==='text'?'answer':'A',
      choices:type==='text'?[]:['A','B','C','D'].map(id=>({id,text:'Option '+id,imageUrl:''}))
    }));
  });
}
test('Informatika Final locks topic, difficulty, type and nine visuals',()=>{
  const {definition,blueprint}=resolveAssessmentDefinition('ubay','informatika','ubay-informatika-final-s1-2026');
  const bank=makeBank();
  assert.equal(bank.length,100);
  for(let i=0;i<30;i++){
    const result=selectAssessmentQuestions([...bank,{...bank[0],id:'UBAID-G7-INF-0001'}],definition,blueprint);
    assert.equal(result.length,30);
    assert.equal(new Set(result.map(q=>q.id)).size,30);
    assert.ok(result.every(q=>bank.some(b=>b.id===q.id)));
    const tally=key=>result.reduce((a,q)=>(a[q[key]]=(a[q[key]]||0)+1,a),{});
    assert.deepEqual(tally('topic'),{"Final S1 — Konsep Berpikir Komputasional":2,"Final S1 — Dekomposisi":2,"Final S1 — Pengenalan Pola":2,"Final S1 — Abstraksi":2,"Final S1 — Algoritma":3,"Final S1 — Debugging":3,"Final S1 — Scratch Interface":3,"Final S1 — Scratch Coordinates":2,"Final S1 — Sequence":2,"Final S1 — Looping":5,"Final S1 — Conditional":4});
    assert.deepEqual(tally('difficulty'),{mudah:8,sedang:15,sulit:7});
    assert.deepEqual(tally('type'),{'multiple-choice':24,text:6});
    assert.equal(result.filter(q=>q.imageUrl).length,9);
  }
  assert.throws(()=>selectAssessmentQuestions(bank.filter(q=>!q.imageUrl),definition,blueprint),e=>e.code==='EXAM_BLUEPRINT_INCOMPLETE');
});
