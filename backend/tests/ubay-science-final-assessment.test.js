import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssessmentDefinition } from '../src/assessment/registry.js';
import { selectAssessmentQuestions } from '../src/assessment/selectors.js';

const specs = [
  ['Plant Adaptations',6,10,4],
  ['Muscles & Joints',6,10,4],
  ['Food Chains & Webs',6,10,4],
  ['Matter & Pressure',7,12,6],
  ['Energy',4,8,3],
];
const visualIds = new Set([121,125,130,138,142,143,147,157,165,167,172,178,181,183,190,200,207,210,212,218]);
function makeBank() {
  let id=121;
  const bank=[];
  for(const [topic,...counts] of specs) {
    for(const [i,n] of counts.entries()) for(let j=0;j<n;j++) {
      bank.push({ id: 'UBAID-G7-SCI-'+String(id++).padStart(4,'0'), topic, semester:'1',
        difficulty:['Mudah','Sedang','Sulit'][i], type:'text', answerKey:'answer', choices:[],
        imageUrl:visualIds.has(id-1)?'https://example.invalid/schematic.svg':'' });
    }
  }
  return bank;
}
test('Ubay Final selects 30 distinct questions from the five pointer topics, with 8/15/7 difficulty', () => {
  const {definition,blueprint}=resolveAssessmentDefinition('ubay','science','ubay-science-final-s1-2026');
  assert.equal(blueprint.durationMinutes,120);
  const bank=makeBank();
  const old={...bank[0],id:'UBAID-G7-SCI-0001'};
  const bian={...bank[0],id:'BIAN-G2-SCI-FINAL-001'};
  for(let i=0;i<30;i++){
    const result=selectAssessmentQuestions([...bank,old,bian],definition,blueprint);
    assert.equal(result.length,30);
    assert.equal(new Set(result.map(q=>q.id)).size,30);
    assert.ok(result.filter(q=>q.imageUrl).length>=7);
    assert.ok(result.every(q=>bank.some(b=>b.id===q.id)));
    const topics={},diff={};
    for(const q of result){topics[q.topic]=(topics[q.topic]||0)+1;diff[q.difficulty]=(diff[q.difficulty]||0)+1;}
    assert.deepEqual(topics, {'Plant Adaptations':6,'Muscles & Joints':6,'Food Chains & Webs':6,'Matter & Pressure':7,'Energy':5});
    assert.deepEqual(diff,{Mudah:8,Sedang:15,Sulit:7});
  }
  assert.throws(()=>selectAssessmentQuestions(bank.filter(q=>q.topic!=='Energy'),definition,blueprint), e=>e.code==='EXAM_BLUEPRINT_INCOMPLETE');
});
