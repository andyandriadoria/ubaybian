// v0.21.2 — Word Ladder puzzle generation and local history.
const RULES = Object.freeze({"bian":{"lengths":[3,4],"maxMoves":5,"recent":100,"endpointGap":10},"ubay":{"lengths":[4,5,6],"maxMoves":8,"recent":200,"endpointGap":20}});
const DAY=86400000;
export function classifyPuzzle(profile,length,moves){
 if(!RULES[profile]?.lengths.includes(length)||!Number.isInteger(moves)||moves<2||moves>RULES[profile].maxMoves)return null;
 if(profile==='bian')return length===3&&moves<=3?'easy':length===4&&moves>=4?'hard':'medium';
 return length===4&&moves<=4?'easy':(length===4&&moves<=6)||(length===5&&moves<=4)||(length===6&&moves<=3)?'medium':'hard';
}

export function buildPuzzlePool(records,profile){
 const rule=RULES[profile];if(!rule||!Array.isArray(records))throw new TypeError('Invalid profile or dictionary');
 const words=new Set();
 for(const r of records){
  if(!r||typeof r.word!=='string'||!(/^[A-Z]{3,6}$/).test(r.word)||!rule.lengths.includes(r.word.length)||r.approved!==true||r.safe!==true||!Array.isArray(r.profiles)||!r.profiles.includes(profile)||typeof r.definition!=='string'||!r.definition.trim())continue;
  if(words.has(r.word))throw new Error('Duplicate approved word: '+r.word);
  words.add(r.word);
 }
 const bins=new Map(),patterns=w=>Array.from(w,(_,i)=>w.slice(0,i)+'*'+w.slice(i+1));
 for(const w of words)for(const p of patterns(w)){if(!bins.has(p))bins.set(p,[]);bins.get(p).push(w);}
 const graph=new Map([...words].map(w=>[w,[...new Set(patterns(w).flatMap(p=>bins.get(p)))].filter(n=>n!==w)]));
 const pool=[];
 for(const start of [...words].sort()){
  const distances=new Map([[start,0]]),queue=[start];
  for(let i=0;i<queue.length;i++){
   const word=queue[i],d=distances.get(word);
   if(d>=rule.maxMoves)continue;
   for(const next of graph.get(word))if(!distances.has(next)){distances.set(next,d+1);queue.push(next);}
  }
  for(const [target,moves] of distances){
   const difficulty=classifyPuzzle(profile,start.length,moves);
   if(start<target&&difficulty)pool.push(Object.freeze({id:start+':'+target,start,target,optimalMoves:moves,length:start.length,difficulty}));
  }
 }
 return Object.freeze(pool);
}

function defaultRandom(){
 if(globalThis.crypto?.getRandomValues)return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
 return Math.random();
}

function randomIndex(n,random){
 const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw new RangeError('Random value must be in [0,1)');
 return Math.floor(n*r);
}

export function chooseGeneratedPuzzle(pool,history,profile,{difficulty='auto',now=Date.now(),random=defaultRandom}={}){
 const rule=RULES[profile];if(!rule||!['auto','easy','medium','hard'].includes(difficulty)||!Number.isFinite(now)||now<0)throw new TypeError('Invalid selection options');
 const blocked=new Set(),endpoints=new Set();
 for(const h of history.slice(-rule.recent))blocked.add(h.id);
 for(const h of history)if(now-h.playedAt<30*DAY)blocked.add(h.id);
 for(const h of history.slice(-rule.endpointGap)){endpoints.add(h.start);endpoints.add(h.target);}
 const groups=new Map();
 for(const p of pool){
  if((difficulty!=='auto'&&p.difficulty!==difficulty)||blocked.has(p.id)||endpoints.has(p.start)||endpoints.has(p.target))continue;
  const group=p.difficulty+':'+p.length;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(p);
 }
 if(!groups.size)return {status:'exhausted',reason:'cooldown-or-no-candidates',difficulty};
 const recent=history.slice(-9);
 const tiers=[...new Set([...groups.keys()].map(k=>k.split(':')[0]))];
 const tierCount=t=>recent.filter(h=>h.difficulty===t).length;
 const least=Math.min(...tiers.map(tierCount)),tied=tiers.filter(t=>tierCount(t)===least);
 const tier=tied[randomIndex(tied.length,random)];
 const keys=[...groups.keys()].filter(k=>k.startsWith(tier+':'));
 const lengthCount=k=>recent.filter(h=>h.start.length===Number(k.split(':')[1])).length;
 const minLength=Math.min(...keys.map(lengthCount)),lengthTies=keys.filter(k=>lengthCount(k)===minLength);
 const options=groups.get(lengthTies[randomIndex(lengthTies.length,random)]);
 const p=options[randomIndex(options.length,random)];
 const reverse=randomIndex(2,random)===1;
 return {status:'ok',puzzle:Object.freeze({...p,start:reverse?p.target:p.start,target:reverse?p.start:p.target})};
}

export function createPuzzleHistory(storage,accountId,profile){
 if(!RULES[profile]||typeof accountId!=='string'||!accountId.trim()||!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw new TypeError('Storage, account ID and profile are required');
 const key='ubaybian:word-ladder:history:v1:'+encodeURIComponent(accountId)+':'+profile;
 const rule=RULES[profile];
 function read(){
  const raw=storage.getItem(key);if(raw===null)return [];
  const payload=JSON.parse(raw);
  if(payload?.version!==1||!Array.isArray(payload.entries))throw new Error('Invalid history format');
  let previous=-1;
  for(const h of payload.entries){
   if(!h||typeof h.start!=='string'||typeof h.target!=='string'||!/^[A-Z]{3,6}$/.test(h.start)||!/^[A-Z]{3,6}$/.test(h.target)||h.start===h.target||h.start.length!==h.target.length||h.id!==[h.start,h.target].sort().join(':')||!classifyPuzzle(profile,h.start.length,h.optimalMoves)||classifyPuzzle(profile,h.start.length,h.optimalMoves)!==h.difficulty||!Number.isFinite(h.playedAt)||h.playedAt<0||h.playedAt<previous)throw new Error('Invalid history entry');
   previous=h.playedAt;
  }
  return payload.entries;
 }
 function append(entries,puzzle,now){
  if(!Number.isFinite(now)||now<0||now<(entries.at(-1)?.playedAt??0))throw new Error('Clock moved backwards');
  const h={id:puzzle.id,start:puzzle.start,target:puzzle.target,optimalMoves:puzzle.optimalMoves,difficulty:puzzle.difficulty,playedAt:now};
  const next=[...entries,h].filter((x,i,a)=>i>=a.length-rule.recent||now-x.playedAt<30*DAY);
  storage.setItem(key,JSON.stringify({version:1,entries:next}));
  return h;
 }
 return Object.freeze({key,read,append});
}

export function createPuzzleService({records,profile,accountId,storage,engine,random=defaultRandom,clock=Date.now,locks=globalThis.navigator?.locks}){
 if(engine?.profile!==profile||typeof engine.makePuzzle!=='function'||typeof engine.startSession!=='function')throw new TypeError('Matching Word Engine required');
 const history=createPuzzleHistory(storage,accountId,profile);
 let pool=null;
 function reserve(difficulty){
  let entries,now;
  try{entries=history.read();now=clock();if(!Number.isFinite(now)||now<0||now<(entries.at(-1)?.playedAt??0))throw new Error('Invalid or backwards clock');}
  catch{return {status:'history-unavailable'};}
  if(!pool)pool=buildPuzzlePool(records,profile);
  const chosen=chooseGeneratedPuzzle(pool,entries,profile,{difficulty,now,random});
  if(chosen.status!=='ok')return chosen;
  const p=chosen.puzzle,verified=engine.makePuzzle(p.start,p.target);
  if(!verified||verified.id!==p.id||verified.optimalMoves!==p.optimalMoves)return {status:'dictionary-mismatch'};
  const session=engine.startSession(verified);
  try{history.append(entries,p,now);}catch{return {status:'history-unavailable'};}
  return {status:'ok',puzzle:p,session};
 }
 async function nextPuzzle({difficulty='auto'}={}){
  if(locks?.request)return locks.request(history.key,()=>reserve(difficulty));
  return reserve(difficulty);
 }
 return Object.freeze({profile,nextPuzzle,history:()=>history.read(),poolSummary:()=>{
  if(!pool)pool=buildPuzzlePool(records,profile);
  const summary={total:pool.length,byDifficulty:{easy:0,medium:0,hard:0},byLength:{}};
  for(const p of pool){summary.byDifficulty[p.difficulty]++;summary.byLength[p.length]=(summary.byLength[p.length]||0)+1;}
  return summary;
 }});
}
