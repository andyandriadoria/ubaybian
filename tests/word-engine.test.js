import test from 'node:test';
import assert from 'node:assert/strict';
import { createWordEngine } from '../word-engine.js';

// Small synthetic test fixture only: never use as the production dictionary.
const definitions={COLD:'Having a low temperature.',CORD:'A thick string.',CARD:'Thick paper.',WARD:'A hospital section.',WARM:'Comfortably hot.',GOLD:'A precious metal.',GOOD:'Of high quality.',WOOD:'Material from trees.',WORD:'A unit of language.',CAT:'A pet animal.',COT:'A small bed.',DOT:'A tiny mark.',DOG:'A pet animal.',PEN:'A writing tool.',PIN:'A pointed piece of metal.',PIG:'A farm animal.',PIT:'A hole in the ground.'};
const records=Object.entries(definitions).map(([word,definition])=>({word,definition,approved:true,safe:true,profiles:word==='WARD'?['ubay']:['bian','ubay']}));
const ubay=createWordEngine(records,'ubay'),bian=createWordEngine(records,'bian');

test('dictionary requires approved safe defined words and profile length',()=>{
  const e=createWordEngine([...records,{word:'BAD',definition:'Not good.',approved:true,safe:false,profiles:['bian']},{word:'BAT',approved:true,safe:true,profiles:['bian']}],'bian');
  assert.equal(e.lookup('BAD'),null);assert.equal(e.lookup('BAT'),null);
  assert.equal(e.lookup('WARD'),null);assert.equal(ubay.lookup('CAT'),null);
  assert.equal(e.lookup('cat').word,'CAT');
});
test('BFS validates endpoints and optimal path',()=>{
  assert.equal(ubay.makePuzzle('COLD','WARM').optimalMoves,4);
  assert.equal(bian.makePuzzle('CAT','DOG').optimalMoves,3);
  assert.equal(bian.makePuzzle('CAT','COT'),null);
  assert.equal(bian.makePuzzle('CAT','PEN'),null);
});
test('sequential move checks and immutable state',()=>{
  const s=ubay.startSession({start:'COLD',target:'WARM'});
  for(const [i,l] of [[2,'X'],[2,'L'],[4,'A'],[0,'GO']]){
    const r=ubay.move(s,i,l);assert.equal(r.ok,false);assert.equal(r.session,s);
  }
  const next=ubay.move(s,2,'R').session;
  assert.deepEqual(next.path,['COLD','CORD']);assert.deepEqual(s.path,['COLD']);
  assert.equal(ubay.move(next,2,'L').reason,'already-used');
  assert.deepEqual(ubay.undo(next).path,['COLD']);
  assert.equal(ubay.hint(s).letter,'R');
});
test('non-optimal route wins',()=>{
  let s=ubay.startSession({start:'COLD',target:'WARM'});
  for(const [i,l] of [[0,'G'],[2,'O'],[0,'W'],[2,'R'],[1,'A'],[3,'M']]){
    const r=ubay.move(s,i,l);assert.equal(r.ok,true);s=r.session;
  }
  assert.equal(s.complete,true);assert.equal(s.path.length-1,6);
  assert.equal(ubay.move(s,0,'C').reason,'complete');
});
test('anti-repeat excludes reversed pairs and recent endpoints; never silently falls back',()=>{
  const pool=[{start:'DOG',target:'CAT'},{start:'CAT',target:'DOT'},{start:'PEN',target:'PIG'}];
  const history=[{start:'CAT',target:'DOG',playedAt:0}];
  assert.equal(bian.choosePuzzle(pool,history,{now:100,random:()=>0}).start,'PEN');
  assert.equal(bian.choosePuzzle(pool.slice(0,2),history,{now:100}),null);
});
test('random selection deduplicates reverse orientation',()=>{
  const pool=[{start:'CAT',target:'DOG'},{start:'DOG',target:'CAT'},{start:'PEN',target:'PIG'}];
  assert.equal(bian.choosePuzzle(pool,[],{random:()=>0}).start,'CAT');
  assert.equal(bian.choosePuzzle(pool,[],{random:()=>0.99}).start,'PEN');
});
