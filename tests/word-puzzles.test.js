import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWordEngine } from '../word-engine.js';
import { buildPuzzlePool, chooseGeneratedPuzzle, classifyPuzzle, createPuzzleHistory, createPuzzleService } from '../word-puzzles.js';

const records=JSON.parse(readFileSync(new URL('../data/word-ladder/editorial-seed.json',import.meta.url),'utf8')).records;
const pools={bian:buildPuzzlePool(records,'bian'),ubay:buildPuzzlePool(records,'ubay')};
const DAY=86400000, NOW=1700000000000;
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
function rng(){let x=1234567;return ()=>((x=Math.imul(x,1664525)+1013904223|0)>>>0)/4294967296;}

test('generated pools contain unique canonical pairs and correct difficulty; sampled paths match original engine',()=>{
  for(const [profile,count] of [['bian',26474],['ubay',92199]]){
    const pool=pools[profile],engine=createWordEngine(records,profile);
    assert.equal(pool.length,count);
    assert.equal(new Set(pool.map(p=>p.id)).size,count);
    for(const p of pool) {
      assert.equal(p.id,[p.start,p.target].sort().join(':'));
      assert.equal(p.difficulty,classifyPuzzle(profile,p.length,p.optimalMoves));
      assert.ok(p.start<p.target);
    }
    for(let i=0;i<pool.length;i+=Math.ceil(pool.length/100)){
      const p=pool[i],verified=engine.makePuzzle(p.start,p.target);
      assert.equal(verified.optimalMoves,p.optimalMoves);
    }
  }
});
test('300 presentations per child without repeat or recent endpoint reuse',()=>{
 for(const profile of ['bian','ubay']){
  const history=[],random=rng(),gap=profile==='bian'?10:20;
  for(let i=0;i<300;i++){
   const now=NOW+i*60000,result=chooseGeneratedPuzzle(pools[profile],history,profile,{now,random});
   assert.equal(result.status,'ok');
   const p=result.puzzle;
   assert.ok(!history.some(h=>h.id===p.id));
   assert.ok(!history.slice(-gap).some(h=>[h.start,h.target].some(w=>w===p.start||w===p.target)));
   history.push({...p,playedAt:now});
  }
 }
});
test('30-day cooldown survives last-N rotation, reversed pair is blocked, no fallback from selected tier',()=>{
 const [p]=pools.bian;
 const other=pools.bian.filter(q=>![q.start,q.target].some(w=>w===p.start||w===p.target)).slice(0,101);
 assert.equal(other.length,101);
 const history=[{...p,start:p.target,target:p.start,playedAt:NOW},...other.map(q=>({...q,playedAt:NOW+1}))];
 assert.equal(chooseGeneratedPuzzle([p],history,'bian',{now:NOW+29*DAY}).status,'exhausted');
 assert.equal(chooseGeneratedPuzzle([p],history,'bian',{now:NOW+30*DAY}).status,'ok');
 const different=p.difficulty==='easy'?'hard':'easy';
 assert.equal(chooseGeneratedPuzzle([p],[],'bian',{difficulty:different,now:NOW}).status,'exhausted');
});
test('recent pair stays blocked after 30 days if still in last N',()=>{
 const [p]=pools.bian;
 assert.equal(chooseGeneratedPuzzle([p],[{...p,playedAt:NOW}],'bian',{now:NOW+31*DAY}).status,'exhausted');
});
test('history persists across service instances and isolates account and profile',async()=>{
 const storage=memory(),engine=createWordEngine(records,'bian');
 const options={records,profile:'bian',accountId:'family-1',storage,engine,random:rng(),clock:()=>NOW,locks:null};
 const first=createPuzzleService(options),a=await first.nextPuzzle();
 assert.equal(a.status,'ok');assert.equal(a.session.path[0],a.puzzle.start);
 const second=createPuzzleService(options),b=await second.nextPuzzle();
 assert.equal(b.status,'ok');assert.notEqual(a.puzzle.id,b.puzzle.id);
 assert.equal(second.history().length,2);
 assert.equal(createPuzzleHistory(storage,'family-2','bian').read().length,0);
 assert.equal(createPuzzleHistory(storage,'family-1','ubay').read().length,0);
});
test('invalid history and storage failures prevent presentation',async()=>{
 const engine=createWordEngine(records,'bian');
 const storage=memory(),options={records,profile:'bian',accountId:'a',storage,engine,clock:()=>NOW,random:rng(),locks:null};
 const h=createPuzzleHistory(storage,'a','bian');
 storage.setItem(h.key,'corrupt');
 assert.equal((await createPuzzleService(options).nextPuzzle()).status,'history-unavailable');
 const p=pools.bian[0];
 storage.setItem(h.key,JSON.stringify({version:1,entries:[{...p,optimalMoves:0,difficulty:null,playedAt:NOW}]}));
 assert.equal((await createPuzzleService(options).nextPuzzle()).status,'history-unavailable');
 const failing={getItem:()=>null,setItem:()=>{throw new Error('quota');}};
 assert.equal((await createPuzzleService({...options,storage:failing}).nextPuzzle()).status,'history-unavailable');
});
test('no unsafe or unapproved entries leak into generated pools',()=>{
 const tiny=records.filter(r=>['CAT','COT','DOT','DOG'].includes(r.word)).map(r=>r.word==='COT'?{...r,approved:false}:r);
 assert.equal(buildPuzzlePool(tiny,'bian').length,0);
});
