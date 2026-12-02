import test from 'node:test';
import assert from 'node:assert/strict';
import { BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT as b, selectBianBahasaIndonesiaFinalQuestions as select } from '../src/bian-bahasa-indonesia-final-assessment.js';
function form(start) {
 const topics=Object.entries(b.topicTargets).flatMap(([t,n])=>Array(n).fill(t));
 return topics.map((topic,i)=>{
  const group=i<5?1:i>=23&&i<=25?2:i>=26&&i<=28?3:0;
  const order=group===1?i+1:group===2?i-22:group===3?i-25:0;
  const type=[21,26,27,28,29].includes(i)?'open-response':[7,11,15,18,22].includes(i)?'text':'multiple-choice';
  return {id:'BIAN-G2-BI-FINAL-'+String(start+i).padStart(3,'0'),semester:'1',topic,type,
   difficulty:i<18?'Mudah':i<27?'Sedang':'Sulit',stimulusId:group?'st-'+start+'-'+group:'',
   stimulusOrder:order,stimulus:group?{imageUrl:group===3?'https://example.test/picture.svg':''}:null,
   choices:type==='multiple-choice'?[{id:'A',text:'a'},{id:'B',text:'b'}]:[],answerKey:type==='multiple-choice'?'A':'x'};
 });
}
test('selects one complete form and preserves ordered stimulus blocks',()=>{
 const bank=[...form(1),...form(31),...form(61),{...form(1)[0],id:'BIAN-G2-BI-S1-001'}];
 for(let i=0;i<15;i++){
  const selected=select(bank);
  assert.equal(selected.length,30);
  assert.equal(new Set(selected.map(q=>Math.floor((Number(q.id.slice(-3))-1)/30))).size,1);
  for(const id of new Set(selected.map(q=>q.stimulusId).filter(Boolean))){
   const indexes=selected.map((q,i)=>q.stimulusId===id?i:-1).filter(i=>i>=0);
   assert.ok(indexes.every((n,i)=>n===indexes[0]+i));
   assert.ok(indexes.every((n,i)=>selected[n].stimulusOrder===i+1));
  }
 }
});
test('rejects missing, duplicate and missing image stimuli',()=>{
 assert.throws(()=>select(form(1).slice(1)),/belum memiliki/);
 const dup=form(1);dup[29].id=dup[0].id;assert.throws(()=>select(dup),/belum memiliki/);
 const missing=form(1);missing[26].stimulus.imageUrl='';assert.throws(()=>select(missing),/belum memiliki/);
});
