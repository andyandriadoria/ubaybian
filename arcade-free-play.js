// Arcade is recreational. No network calls, XP awards or academic writes.
const limits=Object.freeze({'speed-math':60,'memory-grid':5,'memory-matrix':5});
const memory=new Map(),sessions=new Map();
let sequence=0;
const key=profile=>'ubaybian:arcade:free-play:v1:'+encodeURIComponent(String(globalThis.UBAYBIAN_FAMILY_USERNAME||'keluarga').trim().toLowerCase())+':'+profile;
const validProfile=profile=>{if(!['bian','ubay'].includes(profile))throw Error('Invalid arcade profile');};
function records(profile){
 validProfile(profile);const k=key(profile);let saved={};try{saved=JSON.parse(globalThis.localStorage?.getItem(k)||'{}')||{};}catch{}
 const cached=memory.get(k)||{},result={};for(const [id,max] of Object.entries(limits)){const a=saved[id],b=cached[id];const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;result[id]={best:Math.max(count(a?.best),count(b?.best))};}return result;
}
export function freePlayStatus(profile){return {games:records(profile),dailyXp:0,dailyXpCap:0,remainingDailyXp:0};}
export async function freePlayCall(profile,action,body={}){
 validProfile(profile);if(action==='status')return freePlayStatus(profile);
 if(action==='start'){if(!Object.hasOwn(limits,body.gameId))throw Error('Invalid game');const sessionId='free-'+Date.now()+'-'+(++sequence);for(const [id,s] of sessions)if(s.key===key(profile)&&s.gameId===body.gameId)sessions.delete(id);sessions.set(sessionId,{key:key(profile),gameId:body.gameId});return {sessionId,gameId:body.gameId,remainingDailyXp:0};}
 if(action!=='finish')throw Error('Invalid action');const session=sessions.get(body.sessionId);if(!session||session.key!==key(profile))throw Error('Invalid game session');
 if(session.receipt)return session.receipt;
 if(!Number.isSafeInteger(body.score)||body.score<0)throw Error('Invalid score');
 const score=Math.min(body.score,limits[session.gameId]),games=records(profile);games[session.gameId].best=Math.max(games[session.gameId].best,score);memory.set(key(profile),games);try{globalThis.localStorage?.setItem(key(profile),JSON.stringify(games));}catch{}
 session.receipt={gameId:session.gameId,score,xpEarned:0,...freePlayStatus(profile)};return session.receipt;
}
