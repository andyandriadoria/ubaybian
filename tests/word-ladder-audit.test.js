import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWordEngine} from '../word-engine.js';
import {buildPuzzlePool,chooseGeneratedPuzzle} from '../word-puzzles.js';
import {auditDictionary} from '../word-dictionary.js';
import {wordReward,previewRewardStore,progressiveHint} from '../word-ladder.js';
const records=JSON.parse(readFileSync(new URL('../data/word-ladder/editorial-reviewed-preview.json',import.meta.url),'utf8')).records;
const NOW=1800000000000;
test('screened editorial dataset remains preview only and matches audit counts',()=>{
 const audit=auditDictionary(records);
 assert.equal(audit.valid,true);assert.equal(audit.uniqueWords,1131);
 assert.equal(audit.profiles.bian.words,482);assert.equal(audit.profiles.ubay.words,950);
 const bian=createWordEngine(records,'bian'),ubay=createWordEngine(records,'ubay');
 assert.equal(bian.lookup('RASH'),null);assert.ok(ubay.lookup('RASH'));
 assert.equal(bian.lookup('HOE'),null);
});
for(const [profile,count,gap] of [['bian',21208,10],['ubay',92199,20]]){
 test(profile+' — 300 distinct puzzles, shortest paths, legal hints, duplicate completion and zero XP',async()=>{
  const engine=createWordEngine(records,profile),pool=buildPuzzlePool(records,profile),history=[];
  assert.equal(pool.length,count);
  let state=42719;const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const ledger=previewRewardStore(storage,'audit',profile,{locks:null,clock:()=>NOW});
  for(let i=0;i<300;i++){
   const pick=chooseGeneratedPuzzle(pool,history,profile,{now:NOW+i*1000,random});assert.equal(pick.status,'ok');
   const p=pick.puzzle;assert.ok(!history.some(h=>h.id===p.id));assert.ok(!history.slice(-gap).some(h=>[h.start,h.target].some(w=>w===p.start||w===p.target)));
   let session=engine.startSession(p);const path=engine.shortest(p.start,p.target);assert.equal(path.length-1,p.optimalMoves);
   for(let j=1;j<path.length;j++){
    const h=progressiveHint(engine,session,3);assert.equal(h.action,'replace');assert.ok(engine.move(session,h.index,h.letter).ok);
    const index=[...path[j-1]].findIndex((x,k)=>x!==path[j][k]);
    const move=engine.move(session,index,path[j][index]);assert.ok(move.ok);
    if(j===1){assert.equal(engine.move(session,index,path[j-1][index]).ok,false);if(!move.session.complete)assert.equal(engine.undo(move.session).path.length,1);}
    session=move.session;
   }
   assert.ok(session.complete);
   const input={engine,puzzle:p,path,hintCount:0};
   const receipt=await ledger.save(input);assert.equal(receipt.status,'saved');assert.equal(receipt.xp,0);
   assert.equal((await ledger.save(input)).xp,0);
   history.push({...p,playedAt:NOW+i*1000});
  }
  assert.equal(ledger.summary().completed,300);assert.equal(ledger.summary().dailyXp,0);
 });
}
