export const MATRIX_ROUNDS=5,REMEMBER_MS=350;
const levels={bian:[[3,3,5000],[3,3,5000],[3,4,5000],[4,4,4500],[4,5,4500]],ubay:[[4,4,4000],[4,5,4000],[4,6,3500],[5,6,3500],[5,7,3000]]};
export function matrixRound(profile,round,random=Math.random){const setting=levels[profile]?.[round-1];if(!setting)throw Error('Invalid matrix round');const [size,count,scanMs]=setting,pool=Array.from({length:size*size},(_,i)=>i),pattern=[];for(let i=0;i<count;i++)pattern.push(pool.splice(Math.floor(random()*pool.length),1)[0]);return {size,count,scanMs,pattern};}
export function matrixMatch(pattern,selected){const p=new Set(pattern),s=new Set(selected),matched=[...s].filter(i=>p.has(i)).length;return {matched,perfect:p.size===pattern.length&&s.size===selected.length&&s.size===p.size&&matched===p.size};}
const count=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
export function matrixStatus(data){const b=count(data?.games?.['memory-matrix']?.best),xp=count(data?.dailyXp),cap=count(data?.dailyXpCap);return {best:b!==null&&b<=5?b:null,xp,cap:cap>0?cap:null};}
export function matrixReceipt(data,submitted){const score=count(data?.score),xp=count(data?.xpEarned);return data?.gameId==='memory-matrix'&&score!==null&&score===submitted&&score<=5&&xp!==null&&xp<=score?{score,xp}:null;}
export const activationMs=round=>round===1?3000:1000;
export function matrixStreak(outcomes){let run=0,best=0;for(const ok of outcomes){run=ok?run+1:0;best=Math.max(best,run);}return best;}
