/* Presentation only — backend remains authoritative for earned XP and best score. */
const count=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
export function arcadeStatus(state){
 const best=count(state?.games?.['speed-math']?.best),xp=count(state?.dailyXp),cap=count(state?.dailyXpCap);
 const valid=xp!==null&&cap!==null&&cap>0;
 return {best,xp:valid?xp:null,cap:valid?cap:null,remaining:valid?Math.max(0,cap-xp):null,percent:valid?Math.min(100,Math.round(xp/cap*100)):null};
}
export const arcadeCount=count;
export const arcadeLabel=v=>v===null?'—':String(v);

// Keypad is presentation only; the original generator yields integer answers 0–100.
export const validArcadeAnswer=value=>typeof value==='string'&&/^\d{1,3}$/.test(value);
export function keypadValue(value,key){
 const clean=typeof value==='string'&&/^\d{0,3}$/.test(value)?value:'';
 if(key==='clear')return '';
 if(key==='back')return clean.slice(0,-1);
 if(/^[0-9]$/.test(key)&&clean.length<3)return clean+key;
 return clean;
}

export const arcadeSeconds=(deadline,now)=>Math.max(0,Math.min(60,Math.ceil((deadline-now)/1000)));
export const nextStreak=(streak,correct)=>correct?Math.max(0,Number.isSafeInteger(streak)?streak:0)+1:0;

/* Session-only performance, not a new academic grade or persistent achievement. */
export function arcadeAchievement({correct,wrong,combo,previousBest,savedScore,confirmedBest,xpEarned,confirmed=false}={}){
 const c=count(correct),w=count(wrong),b=count(combo),p=count(previousBest),s=count(savedScore),best=count(confirmedBest),xp=count(xpEarned);
 const valid=c!==null&&w!==null&&b!==null&&b<=c;
 const attempts=valid?c+w:null;
 const record=confirmed&&p!==null&&s!==null&&best!==null&&s>p&&best===s;
 return {correct:valid?c:null,wrong:valid?w:null,attempts,combo:valid?b:null,accuracy:attempts>0?Math.round(c/attempts*100):null,record,improvement:record?s-p:null,xp:confirmed?xp:null,kind:record?'record':!valid||attempts===0?'empty':c===0?'retry':b>=3?'combo':'complete'};
}

// The existing backend clamps Speed Math scores to 60 and returns saved receipts on retry.
export function arcadeReceipt(data,submitted){const score=count(data?.score),xpEarned=count(data?.xpEarned),raw=count(submitted);if(data?.gameId!=='speed-math'||raw===null||score!==Math.min(raw,60)||xpEarned===null||xpEarned>score||xpEarned>50)return null;return {score,xpEarned};}
