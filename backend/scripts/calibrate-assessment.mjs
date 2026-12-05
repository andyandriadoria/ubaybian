// Read-only local calibration. Input is a PRIVATE JSON array of
// {profile, subjectId, sheetName, rows, stimulusRows}; include Sheet headers.
// Never commit exported banks, credentials, questions or keys.
import {readFileSync} from 'node:fs';
import {parsePublishedQuestions,parsePublishedStimuli,attachStimuli,sheetConfig} from '../src/questions.js';
import {academicPolicy,balancedAssessment,validateAssessmentStimulusPublication} from '../src/assessment/academic-engine.js';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const runs=Number(process.argv[3]||100);
if(!Array.isArray(input)||!Number.isInteger(runs)||runs<1||runs>1000)throw Error('Use private JSON array and 1–1000 runs');
for(const bank of input){
  try{
    const sheetName=sheetConfig(bank.profile.slug,bank.subjectId).sheetName;
    if(sheetName!==bank.sheetName)throw Error('Sheet name mismatch');
    const policy=academicPolicy(bank.profile,bank.subjectId);
    let available=parsePublishedQuestions(bank.rows);
    validateAssessmentStimulusPublication(bank.rows,available);
    if(available.some(q=>q.stimulusId))available=attachStimuli(available,parsePublishedStimuli(bank.stimulusRows),sheetName,{allowPartial:false});
    const groups=new Map();
    for(const q of available)if(q.stimulusId){const group=groups.get(q.stimulusId)||[];group.push(q);groups.set(q.stimulusId,group);}
    const seen=new Set(),unique=new Set();let exact=0,valid=0,bad=0,maxOverlap=0,prev=new Set(),avgDifficulty=[0,0,0],topicSum=0;
    for(let i=0;i<runs;i++){
      const selected=balancedAssessment(available,policy.difficultyTargets);
      const ids=new Set(selected.map(q=>q.id));
      if(selected.length===30&&ids.size===30)valid++;
      const counts=['mudah','sedang','sulit'].map(d=>selected.filter(q=>q.difficulty.toLowerCase()===d).length);
      if(counts.every((n,k)=>n===policy.difficultyTargets[k]))exact++;
      avgDifficulty=avgDifficulty.map((n,k)=>n+counts[k]);topicSum+=new Set(selected.map(q=>q.topic)).size;
      for(const id of ids)seen.add(id);unique.add([...ids].sort().join('|'));
      if(i)maxOverlap=Math.max(maxOverlap,[...ids].filter(id=>prev.has(id)).length);prev=ids;
      for(const [id,group] of groups){const picked=selected.filter(q=>q.stimulusId===id);if(!picked.length)continue;const p=selected.findIndex(q=>q.stimulusId===id);
        if(picked.length!==group.length||picked.some((q,k)=>q!==selected[p+k]||q.stimulusOrder!==k+1))bad++;
      }
    }
    console.log(JSON.stringify({profile:bank.profile.slug,subject:bank.subjectId,active:available.length,runs,valid,exact,unique:unique.size,seen:seen.size,stimulusSets:groups.size,brokenSets:bad,maxOverlap,avgDifficulty:avgDifficulty.map(n=>n/runs),avgTopics:topicSum/runs}));
    if(valid!==runs||bad)process.exitCode=1;
  }catch(e){console.error(JSON.stringify({profile:bank.profile?.slug,subject:bank.subjectId,error:e.code||e.name}));process.exitCode=1;}
}
