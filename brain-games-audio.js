/* Original short synthesised arcade cues. No media downloads or background music. */
export const SOUND_KEY='ubaybian:arcade-sound:v1';
export const soundPreferences=value=>({enabled:typeof value?.enabled==='boolean'?value.enabled:true,volume:typeof value?.volume==='number'&&Number.isFinite(value.volume)?Math.max(0,Math.min(100,Math.round(value.volume))):40});
export const ARCADE_CUES=Object.freeze({
 activation:[[180,0,.13],[360,.11,.13],[540,.22,.18]],
 count:[[550,0,.12]],go:[[660,0,.12],[880,.10,.20]],
 tap:[[760,0,.035]],correct:[[660,0,.075],[880,.07,.12]],
 wrong:[[260,0,.11],[196,.08,.11]],combo:[[523,0,.09],[659,.08,.09],[784,.16,.13],[1047,.25,.17]],
 final:[[440,0,.10]],complete:[[392,0,.12],[523,.10,.12],[659,.20,.15],[784,.32,.20]],
 record:[[523,0,.10],[659,.09,.10],[784,.18,.10],[1047,.27,.24]]
});
export function createArcadeSound({storage,Context}={}){
 let prefs=soundPreferences(null),ctx=null,master=null,disposed=false;
 const voices=new Map();let lastTap=-Infinity;
 try{storage=storage??globalThis.localStorage;prefs=soundPreferences(JSON.parse(storage?.getItem(SOUND_KEY)||'null'));}catch{}
 const C=Context??globalThis.AudioContext??globalThis.webkitAudioContext;
 function stop(){for(const [o,g] of voices){try{o.stop();}catch{}try{o.disconnect();g.disconnect();}catch{}}voices.clear();lastTap=-Infinity;}
 function set(next){prefs=soundPreferences({...prefs,...next});try{storage?.setItem(SOUND_KEY,JSON.stringify(prefs));}catch{}if(master&&ctx)master.gain.setValueAtTime(prefs.enabled?prefs.volume/100*.18:0,ctx.currentTime);if(!prefs.enabled||!prefs.volume)stop();return {...prefs};}
 function unlock(){if(disposed||!prefs.enabled||!prefs.volume||!C)return;try{if(!ctx){ctx=new C();master=ctx.createGain();master.gain.value=prefs.volume/100*.18;master.connect(ctx.destination);}if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()?.catch(()=>{});}catch{}}
 function play(name){if(disposed||!prefs.enabled||!prefs.volume||!ctx||ctx.state!=='running'||!master)return false;const cue=ARCADE_CUES[name];if(!cue)return false;
 try{const now=ctx.currentTime;if(name==='tap'&&now-lastTap<.045)return false;if(name==='tap')lastTap=now;const level=name==='tap'?.10:name==='final'?.16:name==='wrong'?.17:.24;for(const [freq,delay,duration] of cue){if(voices.size>=12)break;const o=ctx.createOscillator(),g=ctx.createGain();const t=now+delay;o.type=name==='tap'||name==='wrong'?'sine':'triangle';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(master);voices.set(o,g);o.onended=()=>{voices.delete(o);try{o.disconnect();g.disconnect();}catch{}};o.start(t);o.stop(t+duration+.015);}return true;}catch{return false;}}
 function dispose(){disposed=true;stop();try{ctx?.close()?.catch(()=>{});}catch{}ctx=null;master=null;}
 return {get preferences(){return {...prefs};},supported:!!C,set,unlock,play,dispose,stop};
}
