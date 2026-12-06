// UbayBian v0.21.0 - isolated Word Engine foundation.
// Dictionary records must be reviewed and explicitly approved per profile.
// History is supplied oldest-first by the caller; no silent cooldown bypass.
export function createWordEngine(records, profile) {
  const config = {bian:{lengths:[3,4],recent:100,endpointGap:10},ubay:{lengths:[4,5,6],recent:200,endpointGap:20}}[profile];
  if (!config || !Array.isArray(records)) throw new TypeError('Invalid profile or dictionary');
  const normalize = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
  const words = new Map();
  for (const record of records) {
    const word = normalize(record?.word);
    if (!/^[A-Z]+$/.test(word) || !config.lengths.includes(word.length) || record.approved !== true || record.safe !== true || !Array.isArray(record.profiles) || !record.profiles.includes(profile) || typeof record.definition !== 'string' || !record.definition.trim()) continue;
    if (words.has(word)) throw new Error('Duplicate approved word: '+word);
    words.set(word,Object.freeze({word,definition:record.definition.trim()}));
  }
  const buckets=new Map();
  const patterns=word=>Array.from(word,(_,i)=>word.slice(0,i)+'*'+word.slice(i+1));
  for(const word of words.keys()) for(const pattern of patterns(word)) {
    if(!buckets.has(pattern)) buckets.set(pattern,[]);
    buckets.get(pattern).push(word);
  }
  const neighbors=word=>words.has(word)?[...new Set(patterns(word).flatMap(p=>buckets.get(p)||[]))].filter(w=>w!==word):[];
  function shortest(start,target,blocked=[]) {
    start=normalize(start);target=normalize(target);
    if(!words.has(start)||!words.has(target)||start.length!==target.length)return null;
    const seen=new Map([[start,null]]), denied=new Set(blocked);denied.delete(start);
    if(denied.has(target))return null;
    const queue=[start];
    for(let i=0;i<queue.length;i++){
      const word=queue[i];
      if(word===target){const path=[];for(let p=word;p!==null;p=seen.get(p))path.push(p);return path.reverse();}
      for(const next of neighbors(word))if(!seen.has(next)&&!denied.has(next)){seen.set(next,word);queue.push(next);}
    }
    return null;
  }
  const key=(a,b)=>[normalize(a),normalize(b)].sort().join(':');
  function makePuzzle(start,target){
    start=normalize(start);target=normalize(target);
    const path=shortest(start,target);
    if(!path||path.length<3)return null;
    return Object.freeze({id:key(start,target),start,target,optimalMoves:path.length-1});
  }
  function choosePuzzle(pool,history=[],{now=Date.now(),random=Math.random,minMoves=2,maxMoves=Infinity}={}){
    const recent=history.slice(-config.recent), endpoints=new Set(history.slice(-config.endpointGap).flatMap(h=>[normalize(h.start),normalize(h.target)]));
    const blocked=new Set([...recent,...history.filter(h=>Number.isFinite(h.playedAt)&&now-h.playedAt<30*86400000)].map(h=>key(h.start,h.target)));
    const unique=new Map();
    for(const p of pool){
      const a=normalize(p.start),b=normalize(p.target),id=key(a,b);
      if(blocked.has(id)||endpoints.has(a)||endpoints.has(b)||unique.has(id))continue;
      const verified=makePuzzle(a,b);
      if(verified&&verified.optimalMoves>=minMoves&&verified.optimalMoves<=maxMoves)unique.set(id,verified);
    }
    const eligible=[...unique.values()];
    if(!eligible.length)return null;
    const roll=random();if(!Number.isFinite(roll)||roll<0||roll>=1)throw new RangeError('Random must return [0,1)');
    return eligible[Math.floor(roll*eligible.length)];
  }
  function startSession(puzzle){
    const verified=makePuzzle(puzzle.start,puzzle.target);
    if(!verified)throw new Error('Unsolvable puzzle');
    return Object.freeze({puzzle:verified,path:Object.freeze([verified.start]),complete:false});
  }
  function move(session,index,replacement){
    const current=session.path.at(-1),letter=normalize(replacement);
    const reject=reason=>({ok:false,reason,session});
    if(session.complete)return reject('complete');
    if(!Number.isInteger(index)||index<0||index>=current.length||!/^[A-Z]$/.test(letter))return reject('invalid-letter');
    if(current[index]===letter)return reject('unchanged');
    const next=current.slice(0,index)+letter+current.slice(index+1);
    if(!words.has(next))return reject('not-in-approved-dictionary');
    if(session.path.includes(next))return reject('already-used');
    return {ok:true,word:words.get(next),session:Object.freeze({puzzle:session.puzzle,path:Object.freeze([...session.path,next]),complete:next===session.puzzle.target})};
  }
  function undo(session){
    if(session.path.length<=1||session.complete)return session;
    return Object.freeze({puzzle:session.puzzle,path:Object.freeze(session.path.slice(0,-1)),complete:false});
  }
  function hint(session){
    if(session.complete)return null;
    const current=session.path.at(-1),path=shortest(current,session.puzzle.target,session.path.slice(0,-1));
    if(!path||path.length<2)return {action:'undo'};
    const next=path[1],index=Array.from(current).findIndex((l,i)=>l!==next[i]);
    return {action:'replace',index,letter:next[index],remainingMoves:path.length-1};
  }
  return Object.freeze({profile,size:words.size,lookup:word=>words.get(normalize(word))||null,shortest,makePuzzle,choosePuzzle,startSession,move,undo,hint});
}
