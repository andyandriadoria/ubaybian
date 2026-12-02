import test from 'node:test';
import assert from 'node:assert/strict';
import { BIAN_PANCASILA_FINAL_BLUEPRINT as b,selectBianPancasilaFinalQuestions as select } from '../src/bian-pancasila-final-assessment.js';
function form(start) {
 const topics=Object.entries(b.topicTargets).flatMap(([t,n])=>Array(n).fill(t));
 return topics.map((topic,i)=>{
  const type=[3,14,21,24].includes(i)?'open-response':[2,9,10,18,28,29].includes(i)?'text':'multiple-choice';
  return {id:'BIAN-G2-PAN-FINAL-'+String(start+i).padStart(3,'0'),semester:'1',topic,type,
   difficulty:i<18?'Mudah':i<27?'Sedang':'Sulit',imageUrl:[4,5,6,7,8,25,26,27].includes(i)?'https://example.test/p.svg':'',
   choices:type==='multiple-choice'?[{id:'A',text:'yes'},{id:'B',text:'no'}]:[],answerKey:type==='multiple-choice'?'A':'x'};
 });
}
test('selects only one complete Final form and excludes old bank',()=>{
 const bank=[...form(1),...form(31),...form(61),{...form(1)[0],id:'BIAN-G2-PAN-S1-001'}];
 for(let i=0;i<12;i++){const selected=select(bank);assert.equal(selected.length,30);
  assert.equal(new Set(selected.map(q=>Math.floor((Number(q.id.slice(-3))-1)/30))).size,1);
  assert.ok(selected.every(q=>q.id.startsWith('BIAN-G2-PAN-FINAL-')));
  assert.equal(selected.filter(q=>q.imageUrl).length,8);}
});
test('rejects missing or duplicate IDs, wrong topic, and insufficient visuals',()=>{
 assert.throws(()=>select(form(1).slice(1)),/belum memiliki/);
 const dup=form(1);dup[29].id=dup[0].id;assert.throws(()=>select(dup),/belum memiliki/);
 const wrong=form(1);wrong[0].topic='other';assert.throws(()=>select(wrong),/belum memiliki/);
 const missing=form(1);missing[4].imageUrl='';assert.throws(()=>select(missing),/belum memiliki/);
});
