// Existing Memory Grid rules, shared across presentation and tests.
export const MEMORY_ROUNDS=5,SCAN_MS=3000;
const count=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
export function memoryStatus(data){const b=count(data?.games?.['memory-grid']?.best),xp=count(data?.dailyXp),cap=count(data?.dailyXpCap);return {best:b!==null&&b<=5?b:null,xp,cap:cap>0?cap:null};}
export function memoryReceipt(data,submitted){const score=count(data?.score),xp=count(data?.xpEarned);return data?.gameId==='memory-grid'&&score!==null&&score===submitted&&score<=5&&xp!==null&&xp<=score?{score,xp}:null;}
export function memoryRound(random=Math.random){
 const pool=Array.from({length:19},(_,i)=>i+1);
 const pick=arr=>arr.splice(Math.floor(random()*arr.length),1)[0];
 const numbers=Array.from({length:4},()=>pick(pool)),target=Math.floor(random()*4),answer=numbers[target];
 const distractors=Array.from({length:19},(_,i)=>i+1).filter(n=>n!==answer);
 const options=[answer,...Array.from({length:3},()=>pick(distractors))];
 for(let i=options.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
 return {numbers,target,answer,options};
}
