import {apiBase,backendEnabled} from './config.js';
import {getSessionToken} from './api.js?v=0.20.3';
import {controlIcon,setActionContent} from './signature-ui.js?v=0.11.4';
import {createArcadeSound} from './brain-games-audio.js?v=0.20.3';
import {openMathReactor} from './brain-games.js?v=0.20.3';
import {openMatrix} from './memory-matrix.js?v=0.20.3';
import {ARCADE_GAMES,hubStatus} from './arcade-hub-model.js?v=0.20.3';
const el=(tag,cls='',value)=>{const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;};
const btn=(label,cls,fn)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
function cover(game){
 const art=el('div','ah-cover');art.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 260 130');svg.setAttribute('fill','none');
 const make=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n;};
 if(game.id==='speed-math'){
  for(const r of [37,47,58])make('circle',{cx:130,cy:65,r,stroke:'currentColor','stroke-width':r===47?2:1,opacity:r===47?.75:.18,'stroke-dasharray':r===47?'190 105':'none'});
  make('path',{d:'M137 22L101 69H125L117 109 160 55H135Z',fill:'currentColor'});
  for(const [x,y,t] of [[46,41,'+'],[204,96,'−'],[216,31,'×']]){const n=make('text',{x,y,fill:'currentColor','font-size':22,opacity:.5,'text-anchor':'middle'});n.textContent=t;}
 }else{
  for(let i=0;i<16;i++){const lit=[1,4,6,11,14].includes(i);make('rect',{x:76+(i%4)*28,y:10+Math.floor(i/4)*28,width:24,height:24,rx:5,fill:'currentColor','fill-opacity':lit?.78:.1,stroke:'currentColor','stroke-opacity':lit?.9:.35});if(lit){const x=88+i%4*28,y=22+Math.floor(i/4)*28;make('path',{d:'M'+x+' '+(y-5)+'l5 5 -5 5 -5 -5Z',fill:'#fff',opacity:.9});}}
 }
 make('path',{d:'M18 31V14H35M225 14H242V31M18 99V116H35M225 116H242V99',stroke:'currentColor','stroke-width':1.4,opacity:.35});
 art.append(svg);return art;
}
export function renderArcadeHub(profile){
 const root=el('section','arcade-hub');root.dataset.profile=profile.id;
 const route=location.hash,owner=getSessionToken(),audio=createArcadeSound();let disposed=false,controller=null,serial=0;
 const here=()=>!disposed&&root.isConnected&&location.hash===route&&getSessionToken()===owner;
 const nav=el('div','ah-nav'),back=btn('','ah-back',()=>{location.hash='/'+profile.id+'/home';});setActionContent(back,'Kembali Home','chevron-left');
 const profileLabel=el('span','ah-profile',profile.name+' · Grade '+profile.grade);
 const soundTools=el('div','ah-sound'),mute=btn('','ah-tool',()=>{audio.set({enabled:!audio.preferences.enabled});audio.unlock();syncSound();audio.play('tap');});
 const volume=el('input');volume.type='range';volume.min='0';volume.max='100';volume.step='5';volume.setAttribute('aria-label','Volume arcade');const volumeLabel=el('output');
 volume.addEventListener('input',()=>{audio.set({volume:Number(volume.value)});audio.unlock();syncSound();});volume.addEventListener('change',()=>audio.play('tap'));
 function syncSound(){const p=audio.preferences;mute.textContent=p.enabled?'🔊':'🔇';mute.setAttribute('aria-pressed',String(p.enabled));mute.setAttribute('aria-label',p.enabled?'Matikan suara arcade':'Aktifkan suara arcade');volume.value=String(p.volume);volumeLabel.textContent=p.volume+'%';volume.disabled=!p.enabled||!audio.supported;mute.disabled=!audio.supported;}
 // Game dialogs may change the same saved preference. Read it again on return.
 function refreshSound(){refreshWordRecord();const fresh=createArcadeSound();const p=fresh.preferences;fresh.dispose();audio.set(p);syncSound();}
 syncSound();soundTools.append(volume,volumeLabel,mute);nav.append(back,profileLabel,soundTools);
 const hero=el('header','ah-hero'),copy=el('div','ah-hero-copy');copy.append(el('p','ah-kicker','SIGNATURE GAME LIBRARY'),el('h1','','UbayBian Arcade'),el('p','ah-subtitle','Train your brain. Play your way.'),el('p','ah-tagline','PLAY · THINK · ACHIEVE'));
 const heroArt=el('div','ah-hero-art'),img=el('img');img.src=profile.id==='bian'?'assets/companion-bian-focus.svg':'assets/companion-ubay-focus.svg';img.alt='';const controllerArt=el('img','ah-controller');controllerArt.src='assets/arcade-controller.svg?v=0.20.3';controllerArt.alt='';heroArt.append(controllerArt,img);hero.append(copy,heroArt);
 const gameHead=el('div','ah-section-head'),gameMeta=el('div','ah-game-meta'),note=el('span','ah-note','Memuat rekor…');note.setAttribute('role','status');const retry=btn('Muat ulang rekor','ah-retry',()=>refresh());retry.hidden=true;gameMeta.append(note,retry);gameHead.append(el('h2','','Choose your game'),gameMeta);
 const library=el('div','ah-library'),records=new Map();
 for(const game of ARCADE_GAMES.filter(g=>g.available)){
  const card=el('article','ah-game');card.dataset.accent=game.accent;card.dataset.game=game.id;
  const detail=el('div','ah-game-detail');detail.append(el('p','ah-kicker',game.skill),el('h3','',game.name),el('p','ah-description',game.description));
  const best=el('span','ah-record','Rekor · —');records.set(game.id,best);
  const play=btn('','ah-play',()=>{if(!here()||document.querySelector('dialog[open]'))return;audio.stop();play.focus({preventScroll:true});if(game.id==='speed-math')openMathReactor(profile);else if(game.id==='memory-matrix')openMatrix(profile,play);});play.setAttribute('aria-label','Main '+game.name);play.setAttribute('aria-haspopup','dialog');setActionContent(play,'PLAY','play');
  const bottom=el('div','ah-game-bottom');bottom.append(best,play);detail.append(bottom);card.append(cover(game),detail);library.append(card);
 }
 // Word Ladder is a development preview, not a backend XP/record game yet.
 const wordCard=el('article','ah-game ah-word-preview');wordCard.dataset.accent='emerald';wordCard.dataset.game='word-ladder';
 const wordCover=el('div','ah-cover'),wordArt=el('div','ah-word-preview-art');wordArt.setAttribute('aria-hidden','true');
 for(const [i,w] of ['CAT','COT','DOT','DOG'].entries()){const row=el('span');for(const [j,l] of [...w].entries()){const tile=el('i','',l);if(i&&l!==['CAT','COT','DOT','DOG'][i-1][j])tile.dataset.changed='true';row.append(tile);}wordArt.append(row);}wordCover.append(wordArt);
 const wordDetail=el('div','ah-game-detail');wordDetail.append(el('p','ah-kicker','VOCABULARY & LOGIC'),el('h3','','Word Ladder'),el('p','ah-description','One letter at a time. Find your way to the target word.'));
 const wordBottom=el('div','ah-game-bottom'),wordPlay=btn('','ah-play',async()=>{if(!here()||document.querySelector('dialog[open]')||wordPlay.disabled)return;wordPlay.disabled=true;try{const {openWordLadder}=await import('./word-ladder.js?v=0.21.6');if(!here()||document.querySelector('dialog[open]'))return;audio.stop();wordPlay.focus({preventScroll:true});openWordLadder(profile,wordPlay);}catch{wordPlay.textContent='Retry';}finally{wordPlay.disabled=false;}});wordPlay.setAttribute('aria-label','Play Word Ladder preview');wordPlay.setAttribute('aria-haspopup','dialog');setActionContent(wordPlay,'PLAY','play');
 const wordRecord=el('span','ah-record','Demo · 0 ladders');function refreshWordRecord(){import('./word-ladder.js?v=0.21.6').then(({previewRewardStore})=>{if(!here())return;const accountId='family:'+String(globalThis.UBAYBIAN_FAMILY_USERNAME||'keluarga').trim().toLowerCase();const m=previewRewardStore(localStorage,accountId,profile.id).summary();wordRecord.textContent='Demo · '+m.completed+' ladders · '+m.perfect+' perfect';}).catch(()=>{if(here())wordRecord.textContent='Demo · progress unavailable';});}wordBottom.append(wordRecord,wordPlay);queueMicrotask(refreshWordRecord);wordDetail.append(wordBottom);wordCard.append(wordCover,wordDetail);library.append(wordCard);
 const futureHead=el('div','ah-section-head');futureHead.append(el('h2','','Next adventures'),el('span','','Coming soon'));
 const future=el('div','ah-future');for(const game of ARCADE_GAMES.filter(g=>!g.available)){const item=el('article','ah-future-card');item.dataset.accent=game.accent;const icon=el('span','ah-future-icon');icon.append(controlIcon(game.icon));const text=el('div');text.append(el('h3','',game.name),el('p','',game.skill));item.append(icon,text);future.append(item);}
 root.append(nav,hero,gameHead,library,futureHead,future);
 function showStatus(m){for(const [id,n] of records){const value=m.records[id];n.textContent='Rekor · '+(value===null?'—':value+(id==='memory-matrix'?'/5':''));n.dataset.record=value===null?'unknown':'known';}}
 async function refresh(){if(!here())return;refreshWordRecord();const seq=++serial;controller?.abort();const c=new AbortController();controller=c;note.textContent='Memuat rekor…';retry.hidden=true;const timer=setTimeout(()=>c.abort(),12000);
  try{if(!backendEnabled)throw Error('Backend belum aktif');const headers=new Headers({Accept:'application/json'});if(owner)headers.set('Authorization','Bearer '+owner);const response=await fetch(apiBase+'/v1/games/'+encodeURIComponent(profile.id)+'/status',{headers,cache:'no-store',signal:c.signal});if(!response.ok)throw Error('Status tidak tersedia');const data=await response.json();if(!here()||seq!==serial)return;const m=hubStatus(data);showStatus(m);const confirmed=Object.values(m.records).every(v=>v!==null);note.textContent=confirmed?(ARCADE_GAMES.filter(g=>g.available).length+1)+' game tersedia':'Rekor belum terkonfirmasi';retry.hidden=confirmed;
  }catch{if(here()&&seq===serial){note.textContent='Rekor belum diperbarui.';retry.hidden=false;}}finally{clearTimeout(timer);if(controller===c)controller=null;}
 }
 root.refreshStatus=refresh;root.refreshSound=refreshSound;root.dispose=()=>{disposed=true;controller?.abort();audio.dispose();document.removeEventListener('visibilitychange',silence);};function silence(){if(document.hidden)audio.stop();}document.addEventListener('visibilitychange',silence);return root;
}
