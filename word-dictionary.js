// v0.21.1: normalized candidate staging and reproducible dictionary graph audit.
// External entries stay unapproved until separately reviewed; frequency is not age certification.
export function stageCandidates(entries,{blocked=[]}={}){
  if(!Array.isArray(entries))throw new TypeError('Expected normalized lexical entries');
  const deny=new Set(blocked.map(w=>String(w).toLowerCase()));
  const seen=new Set(), candidates=[], rejected={invalid:0,duplicate:0,blocked:0};
  for(const e of entries){
    const word=typeof e?.word==='string'?e.word.trim():'';
    if(!/^[a-z]{3,6}$/.test(word)||typeof e.definition!=='string'||!e.definition.trim()||typeof e.lexicalRef!=='string'||!e.lexicalRef.trim()||e.source!=='open-english-wordnet'||e.properName===true||e.abbreviation===true||e.archaic===true){rejected.invalid++;continue;}
    if(deny.has(word)){rejected.blocked++;continue;}
    if(seen.has(word)){rejected.duplicate++;continue;}
    seen.add(word);
    const zipf=typeof e.zipf==='number'&&Number.isFinite(e.zipf)&&e.zipf>=0&&e.zipf<=8?e.zipf:null;
    const proposedProfiles=[];
    if(zipf!==null&&zipf>=4.5&&word.length<=4)proposedProfiles.push('bian');
    if(zipf!==null&&zipf>=3.5&&word.length>=4)proposedProfiles.push('ubay');
    candidates.push({word:word.toUpperCase(),definition:e.definition.trim(),source:e.source,lexicalRef:e.lexicalRef,frequency:zipf,frequencySource:zipf===null?null:'wordfreq',proposedProfiles,profiles:[],approved:false,safe:false,reviewStatus:'pending'});
  }
  return {candidates,rejected};
}

export function auditDictionary(records){
  if(!Array.isArray(records))throw new TypeError('Expected records');
  const seen=new Set(),issues=[];
  for(const r of records){
    if(!r||typeof r.word!=='string'||!/^[A-Z]{3,6}$/.test(r.word)){issues.push('invalid word');continue;}
    if(seen.has(r.word))issues.push('duplicate '+r.word);seen.add(r.word);
    if(typeof r.definition!=='string'||!r.definition.trim())issues.push('missing definition '+r.word);
    if(r.approved!==true||r.safe!==true)issues.push('unapproved '+r.word);
    if(!Array.isArray(r.profiles)||!r.profiles.length||new Set(r.profiles).size!==r.profiles.length||r.profiles.some(p=>!['bian','ubay'].includes(p)||(p==='bian'&&r.word.length>4)||(p==='ubay'&&r.word.length<4)))issues.push('profile mismatch '+r.word);
  }
  if(issues.length)return {valid:false,issues};
  const report={};
  for(const profile of ['bian','ubay']){
    const eligible=records.filter(r=>r.profiles.includes(profile)), byLength={};
    for(const length of [...new Set(eligible.map(r=>r.word.length))].sort()){
      const words=eligible.filter(r=>r.word.length===length).map(r=>r.word), bins=new Map();
      const pats=w=>Array.from(w,(_,i)=>w.slice(0,i)+'*'+w.slice(i+1));
      for(const w of words)for(const p of pats(w)){if(!bins.has(p))bins.set(p,[]);bins.get(p).push(w);}
      const graph=new Map(words.map(w=>[w,[...new Set(pats(w).flatMap(p=>bins.get(p)))].filter(x=>x!==w)]));
      const remaining=new Set(words), sizes=[];let connectedPairs=0,pairsInTargetRange=0,isolated=0;
      while(remaining.size){const first=remaining.values().next().value,q=[first];remaining.delete(first);for(let i=0;i<q.length;i++)for(const x of graph.get(q[i]))if(remaining.delete(x))q.push(x);sizes.push(q.length);if(q.length===1)isolated++;connectedPairs+=q.length*(q.length-1)/2;}
      for(const w of words){const dist=new Map([[w,0]]),q=[w];for(let i=0;i<q.length;i++){const d=dist.get(q[i]);if(d>=(profile==='bian'?5:8))continue;for(const x of graph.get(q[i]))if(!dist.has(x)){dist.set(x,d+1);q.push(x);}}for(const [x,d] of dist)if(x>w&&d>=2)pairsInTargetRange++;}
      byLength[length]={words:words.length,largestComponent:Math.max(...sizes),isolated,connectedPairs,pairsInTargetRange};
    }
    report[profile]={words:eligible.length,byLength};
  }
  return {valid:true,uniqueWords:seen.size,profiles:report};
}
