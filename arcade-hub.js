import {apiBase,backendEnabled} from './config.js';
import {getSessionToken} from './api.js?v=0.16.1.1';
import {controlIcon,setActionContent} from './signature-ui.js?v=0.11.4';
import {createArcadeSound} from './brain-games-audio.js?v=0.16.1.1';
import {openMathReactor} from './brain-games.js?v=0.16.1.1';
import {openMemory} from './memory-grid.js?v=0.16.1.1';
import {ARCADE_GAMES,hubStatus} from './arcade-hub-model.js?v=0.16.1.1';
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
  for(let i=0;i<16;i++){const lit=[1,4,6,11,14].includes(i);make('rect',{x:76+(i%4)*28,y:10+Math.floor(i/4)*28,width:24,height:24,rx:5,fill:'currentColor','fill-opacity':lit?.78:.1,stroke:'currentColor','stroke-opacity':lit?.9:.35});if(lit)make('circle',{cx:88+i%4*28,cy:22+Math.floor(i/4)*28,r:3,fill:'#fff',opacity:.8});}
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
 function refreshSound(){const fresh=createArcadeSound();const p=fresh.preferences;fresh.dispose();audio.set(p);syncSound();}
 syncSound();soundTools.append(volume,volumeLabel,mute);nav.append(back,profileLabel,soundTools);
 const hero=el('header','ah-hero'),copy=el('div','ah-hero-copy');copy.append(el('p','ah-kicker','SIGNATURE GAME LIBRARY'),el('h1','','UbayBian Arcade'),el('p','ah-subtitle','Train your brain. Play your way.'),el('p','ah-tagline','PLAY · THINK · ACHIEVE'));
 const heroArt=el('div','ah-hero-art'),img=el('img');img.src=profile.id==='bian'?'assets/companion-bian-focus.svg':'assets/companion-ubay-focus.svg';img.alt='';const controllerArt=el('img','ah-controller');controllerArt.src='assets/arcade-controller.svg?v=0.16.1.1';controllerArt.alt='';heroArt.append(controllerArt,img);hero.append(copy,heroArt);
 const meter=el('section','ah-meter'),meterHead=el('div','ah-meter-head'),meterText=el('strong','','—'),meterTrack=el('div','ah-meter-track'),fill=el('span'),note=el('p','ah-note','Memuat XP dan rekor…');note.setAttribute('role','status');meterTrack.setAttribute('role','progressbar');meterTrack.setAttribute('aria-label','XP Arcade hari ini');meterTrack.setAttribute('aria-valuemin','0');meterTrack.setAttribute('aria-valuemax','100');meterTrack.append(fill);meterHead.append(el('span','','Daily Arcade XP'),meterText);
 const retry=btn('Muat ulang','ah-retry',()=>refresh());retry.hidden=true;meter.append(meterHead,meterTrack,note,retry);
 const gameHead=el('div','ah-section-head');gameHead.append(el('h2','','Choose your game'),el('span','','2 game tersedia'));
 const library=el('div','ah-library'),records=new Map();
 for(const game of ARCADE_GAMES.filter(g=>g.available)){
  const card=el('article','ah-game');card.dataset.accent=game.accent;card.dataset.game=game.id;
  const detail=el('div','ah-game-detail');detail.append(el('p','ah-kicker',game.skill),el('h3','',game.name),el('p','ah-description',game.description));
  const best=el('span','ah-record','Rekor · —');records.set(game.id,best);
  const play=btn('','ah-play',()=>{if(!here()||document.querySelector('dialog[open]'))return;audio.stop();play.focus({preventScroll:true});if(game.id==='speed-math')openMathReactor(profile);else if(game.id==='memory-grid')openMemory(profile,play);});play.setAttribute('aria-label','Main '+game.name);play.setAttribute('aria-haspopup','dialog');setActionContent(play,'PLAY','play');
  const bottom=el('div','ah-game-bottom');bottom.append(best,play);detail.append(bottom);card.append(cover(game),detail);library.append(card);
 }
 const futureHead=el('div','ah-section-head');futureHead.append(el('h2','','Next adventures'),el('span','','Coming soon'));
 const future=el('div','ah-future');for(const game of ARCADE_GAMES.filter(g=>!g.available)){const item=el('article','ah-future-card');item.dataset.accent=game.accent;const icon=el('span','ah-future-icon');icon.append(controlIcon(game.icon));const text=el('div');text.append(el('h3','',game.name),el('p','',game.skill));item.append(icon,text);future.append(item);}
 root.append(nav,hero,meter,gameHead,library,futureHead,future);
 function showStatus(m){meterText.textContent=m.xp===null?'— XP':m.xp+' / '+m.cap+' XP';fill.style.width=(m.percent??0)+'%';if(m.percent===null)meterTrack.removeAttribute('aria-valuenow');else meterTrack.setAttribute('aria-valuenow',String(m.percent));for(const [id,n] of records){const value=m.records[id];n.textContent='Rekor · '+(value===null?'—':value+(id==='memory-grid'?'/5':''));}}
 async function refresh(){if(!here())return;const seq=++serial;controller?.abort();const c=new AbortController();controller=c;note.textContent='Memuat XP dan rekor…';retry.hidden=true;showStatus(hubStatus(null));const timer=setTimeout(()=>c.abort(),12000);
  try{if(!backendEnabled)throw Error('Backend belum aktif');const headers=new Headers({Accept:'application/json'});if(owner)headers.set('Authorization','Bearer '+owner);const response=await fetch(apiBase+'/v1/games/'+encodeURIComponent(profile.id)+'/status',{headers,cache:'no-store',signal:c.signal});if(!response.ok)throw Error('Status tidak tersedia');const data=await response.json();if(!here()||seq!==serial)return;const m=hubStatus(data);showStatus(m);note.textContent=m.xp===null?'XP belum dapat dikonfirmasi.':m.xp===m.cap?'Batas XP hari ini tercapai. Kamu tetap bisa bermain.':'XP digunakan bersama oleh semua game.';retry.hidden=m.xp!==null&&Object.values(m.records).every(v=>v!==null);
  }catch{if(here()&&seq===serial){note.textContent='XP dan rekor belum dapat dimuat. Coba lagi.';retry.hidden=false;}}finally{clearTimeout(timer);if(controller===c)controller=null;}
 }
 root.refreshStatus=refresh;root.refreshSound=refreshSound;root.dispose=()=>{disposed=true;controller?.abort();audio.dispose();};return root;
}
