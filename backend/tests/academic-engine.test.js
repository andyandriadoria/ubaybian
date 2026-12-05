import test from 'node:test';
import assert from 'node:assert/strict';
import { academicPolicy, balancedAssessment, validateAssessmentStimulusPublication } from '../src/assessment/academic-engine.js';
import { drawAssessmentQuestions } from '../src/exam-service.js';
const question=(id,difficulty='Mudah',extra={})=>({id:String(id),difficulty,topic:'Topic '+(id%6),semester:'1',type:'text',prompt:'Question '+id,answerKey:'1',choices:[],...extra});
const counts=rows=>['Mudah','Sedang','Sulit'].map(d=>rows.filter(q=>q.difficulty===d).length);
const bank=Array.from({length:90},(_,i)=>question(i,['Mudah','Sedang','Sulit'][Math.floor(i/30)]));
test('grade targets exactly when feasible; sessions vary without duplicate IDs',()=>{
  for(const [grade,expected] of [[2,[15,12,3]],[7,[9,15,6]],[3,[15,12,3]],[8,[9,15,6]]]){
    const results=new Set();
    for(let i=0;i<4;i++){
      const selected=drawAssessmentQuestions(bank,{grade});
      assert.deepEqual(counts(selected),expected);
      assert.equal(new Set(selected.map(q=>q.id)).size,30);
      results.add(selected.map(q=>q.id).sort().join(','));
    }
    assert.ok(results.size>1);
  }
});
test('fallback achieves closest feasible difficulty and exactly 30',()=>{
  const rows=[...Array.from({length:25},(_,i)=>question(i)),...Array.from({length:12},(_,i)=>question(i+25,'Sedang'))];
  const result=balancedAssessment(rows,[9,15,6]);
  assert.deepEqual(counts(result),[18,12,0]);
  assert.throws(()=>balancedAssessment(rows.slice(0,29),[9,15,6]),{code:'EXAM_BANK_INCOMPLETE'});
});
test('atomic stimulus blocks stay consecutive and ordered; snapshot includes passage',()=>{
  const rows=Array.from({length:40},(_,i)=>{
    const group=Math.floor(i/5);
    return question(i,['Mudah','Sedang','Sulit'][group%3],{stimulusId:'s'+group,stimulusOrder:i%5+1,stimulus:{id:'s'+group,title:'Passage',text:'Read me',order:i%5+1,total:5}});
  });
  const selected=balancedAssessment(rows,[9,15,6]);
  assert.equal(selected.length,30);
  for(let i=0;i<30;i+=5){
    const block=selected.slice(i,i+5);
    assert.equal(new Set(block.map(q=>q.stimulusId)).size,1);
    assert.deepEqual(block.map(q=>q.stimulusOrder),[1,2,3,4,5]);
    assert.ok(block.every(q=>q.prompt.includes('Read me')));
  }
});
test('impossible exact packing never splits stimulus',()=>{
  const rows=Array.from({length:42},(_,i)=>question(i,'Mudah',{stimulusId:'s'+Math.floor(i/7),stimulusOrder:i%7+1}));
  assert.throws(()=>balancedAssessment(rows,[15,12,3]),{code:'EXAM_STIMULUS_INCOMPLETE'});
});
test('mixed block plus singles reaches exact target; rejects duplicate IDs',()=>{
  const rows=bank.map(q=>({...q}));
  for(let i=0;i<3;i++) Object.assign(rows[i*30],{stimulusId:'mix',stimulusOrder:i+1});
  assert.deepEqual(counts(balancedAssessment(rows,[9,15,6])),[9,15,6]);
  assert.throws(()=>balancedAssessment([...rows,rows[0]],[9,15,6]),{code:'INVALID_PUBLISHED_BANK'});
});
test('topic/type/visual proportional balancing with abundant interchangeable questions',()=>{
  const rows=Array.from({length:120},(_,i)=>question(i,'Sedang',{topic:'T'+(i%6),type:i%2?'text':'open-response',imageUrl:i%4===0?'https://example.test/image.svg':''}));
  const result=balancedAssessment(rows,[9,15,6]);
  assert.equal(new Set(result.map(q=>q.topic)).size,6);
  assert.ok(Math.abs(result.filter(q=>q.type==='text').length-15)<=2);
  assert.ok(Math.abs(result.filter(q=>q.imageUrl).length-7.5)<=2);
});
test('policy preserves existing durations, supports next grade, and uses July Jakarta academic year',()=>{
  const before=Date.parse('2027-06-30T16:59:59Z'), after=before+1000;
  assert.deepEqual(academicPolicy({slug:'bian',grade:3},'science',before),{grade:3,durationMinutes:60,academicYear:'2026/2027',difficultyTargets:[15,12,3]});
  assert.equal(academicPolicy({slug:'ubay',grade:8},'math',after).academicYear,'2027/2028');
  assert.throws(()=>academicPolicy({slug:'bian',grade:3},'informatika'),{code:'ASSESSMENT_POLICY_INVALID'});
});

test('equal-distance fallback preserves easy quota if hard unavailable',()=>{
  const rows=Array.from({length:90},(_,i)=>question(i,i<50?'Mudah':'Sedang'));
  for(let i=0;i<5;i++)assert.deepEqual(counts(balancedAssessment(rows,[15,12,3])),[15,15,0]);
});
test('Assessment blocks partial publication across original Sheet rows',()=>{
  const row=(id,status,stimulus,order)=>{const r=Array(21).fill('');r[0]=id;r[17]=status;r[19]=stimulus;r[20]=order;return r};
  const active=[question(1,'Mudah',{stimulusId:'s',stimulusOrder:1})];
  assert.throws(()=>validateAssessmentStimulusPublication([[],row('1','Aktif','s',1),row('2','Draft','s',2)],active),{code:'EXAM_STIMULUS_PARTIAL_PUBLICATION'});
  assert.doesNotThrow(()=>validateAssessmentStimulusPublication([[],row('1','Aktif','s',1),row('2','Published','s',2),row('3','Draft','other',1)],active));
});
test('Assessment rejects invalid order before draw, even with adequate singles',()=>{
  const rows=[...bank,question(99,'Mudah',{stimulusId:'gap',stimulusOrder:2})];
  assert.throws(()=>balancedAssessment(rows,[9,15,6]),{code:'STIMULUS_ORDER_INVALID'});
});
