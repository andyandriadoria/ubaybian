import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditDictionary, stageCandidates } from '../word-dictionary.js';
import { createWordEngine } from '../word-engine.js';

const seed=JSON.parse(readFileSync(new URL('../data/word-ladder/editorial-seed.json',import.meta.url),'utf8'));
test('editorial seed has unique words, definitions, and correct profiles',()=>{
  const audit=auditDictionary(seed.records);
  assert.equal(audit.valid,true);
  assert.equal(audit.uniqueWords,1149);
  assert.equal(audit.profiles.bian.words,524);
  assert.equal(audit.profiles.ubay.words,950);
  assert.equal(createWordEngine(seed.records,'bian').size,524);
  assert.equal(createWordEngine(seed.records,'ubay').size,950);
  assert.equal(audit.profiles.bian.byLength[3].pairsInTargetRange,15454);
  assert.equal(audit.profiles.ubay.byLength[6].pairsInTargetRange,628);
});
test('audit rejects unsafe, missing-definition and duplicate records',()=>{
  const good={word:'CAT',definition:'A pet animal.',approved:true,safe:true,profiles:['bian']};
  assert.equal(auditDictionary([good,good]).valid,false);
  assert.equal(auditDictionary([{...good,safe:false}]).valid,false);
  assert.equal(auditDictionary([{...good,definition:''}]).valid,false);
  assert.equal(auditDictionary([{...good,profiles:['ubay']}]).valid,false);
});
test('external lexical evidence and frequency only produce candidates, never approved words',()=>{
  const e={word:'cat',definition:'Test fixture.',source:'open-english-wordnet',lexicalRef:'fixture-only',zipf:5};
  const result=stageCandidates([e,e,{...e,word:'NASA'},{...e,word:'bad'},{...e,word:'plane',zipf:4.1},{...e,word:'dog',zipf:null}],{blocked:['bad']});
  assert.equal(result.candidates.length,3);
  assert.deepEqual(result.rejected,{invalid:1,duplicate:1,blocked:1});
  assert.deepEqual(result.candidates[0].proposedProfiles,['bian']);
  assert.deepEqual(result.candidates[1].proposedProfiles,['ubay']);
  assert.deepEqual(result.candidates[2].proposedProfiles,[]);
  assert.equal(createWordEngine(result.candidates,'bian').size,0);
  assert.equal(createWordEngine(result.candidates,'ubay').size,0);
});
