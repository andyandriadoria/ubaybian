import test from 'node:test';
import assert from 'node:assert/strict';
import { BIAN_PAIBP_FINAL_BLUEPRINT as b,selectBianPaibpFinalQuestions as select } from '../src/bian-paibp-final-assessment.js';
function form(start) {
 const topics=Object.entries(b.topicTargets).flatMap(([t,n])=>Array(n).fill(t));
 return topics.map((topic,i)=>{
  const type=[7,12,20,25].includes(i)?'open-response':[3,6,11,16,19,24].includes(i)?'text':'multiple-choice';
  return {id:'BIAN-G2-PAIBP-FINAL-'+String(start+i).padStart(3,'0'),semester:'1',topic,type,
   difficulty:i<18?'Mudah':i<27?'Sedang':'Sulit',
   choices:type==='multiple-choice'?[{id:'A',text:'yes'},{id:'B',text:'no'}]:[],answerKey:type==='multiple-choice'?'A':'x'};
 });
}
test('selects a single complete Final form and excludes Midterm and Practice',()=>{
 const bank=[...form(1),...form(31),...form(61),{...form(1)[0],id:'BIAN-G2-PAIBP-S1-001'},{...form(1)[0],id:'BIAN-G2-PAIBP-S1-P001'}];
 for(let i=0;i<12;i++){const selected=select(bank);assert.equal(selected.length,30);
  assert.equal(new Set(selected.map(q=>Math.floor((Number(q.id.slice(-3))-1)/30))).size,1);
  assert.ok(selected.every(q=>q.id.startsWith('BIAN-G2-PAIBP-FINAL-')));}
});
test('rejects missing or duplicate IDs, wrong topic, type, difficulty, semester',()=>{
 assert.throws(()=>select(form(1).slice(1)),/belum memiliki/);
 const dup=form(1);dup[29].id=dup[0].id;assert.throws(()=>select(dup),/belum memiliki/);
 for(const [key,val] of [['topic','other'],['type','other'],['difficulty','other'],['semester','2']]){
   const wrong=form(1);wrong[0][key]=val;assert.throws(()=>select(wrong),/belum memiliki/);
 }
});
