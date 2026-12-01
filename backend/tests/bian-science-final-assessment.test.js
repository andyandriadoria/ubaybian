import test from 'node:test';
import assert from 'node:assert/strict';
import { BIAN_SCIENCE_FINAL_BLUEPRINT as b, selectBianScienceFinalQuestions as select } from '../src/bian-science-final-assessment.js';
function form(start) {
  return Object.entries(b.topicTargets).flatMap(([topic,n]) => Array.from({length:n},()=>topic)).map((topic,i)=>({
    id:'BIAN-G2-SCI-FINAL-'+String(start+i).padStart(3,'0'), topic, semester:'1',
    difficulty:i<30?'Mudah':'Sedang', type:i<36?'multiple-choice':'text',
    imageUrl:i<26?'https://example.test/diagram.svg':'',
    answerKey:i<36?'A':'word',choices:i<36?[{id:'A',text:'answer'},{id:'B',text:'other'}]:[]
  }));
}
test('Final selector returns a complete isolated form even with Mid and Practice rows present',()=>{
  const bank=[...form(1),...form(45),...form(89),{...form(1)[0],id:'BIAN-G2-SCI-MID-001'},{...form(1)[0],id:'BIAN-G2-SCI-FINAL-P001'}];
  for(let i=0;i<30;i++){
    const picked=select(bank);
    assert.equal(picked.length,44);
    assert.ok(picked.every(q=>/^BIAN-G2-SCI-FINAL-\d{3}$/.test(q.id)));
    assert.equal(new Set(picked.map(q=>Math.floor((Number(q.id.slice(-3))-1)/44))).size,1);
  }
});
test('Final rejects incomplete forms and duplicate IDs',()=>{
  assert.throws(()=>select(form(1).slice(1)),/belum memiliki/);
  const f=form(1);f[43].id=f[0].id;
  assert.throws(()=>select(f),/belum memiliki/);
});
