/* Signature Robot Lab — read-only view of existing progression data. */
import {controlIcon} from './signature-ui.js?v=0.11.4';
export const ROBOT_LEVELS=Object.freeze([
 {level:1,minXp:0,title:'Rookie Bot',note:'Awal perjalanan belajar.'},
 {level:2,minXp:100,title:'Curious Bot',note:'Selalu ingin tahu hal baru.'},
 {level:3,minXp:300,title:'Smart Explorer',note:'Makin berani menjelajah.'},
 {level:4,minXp:700,title:'Knowledge Ranger',note:'Pengetahuan makin luas.'},
 {level:5,minXp:1500,title:'Brain Commander',note:'Semakin fokus dan tangguh.'},
 {level:6,minXp:3000,title:'UbayBian Legend',note:'Puncak evolusi robot.'}
].map(Object.freeze));
const count=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
const fmt=v=>v===null?'—':new Intl.NumberFormat('id-ID').format(v);
// An unopened evolution must never display 100%, even at the rounding boundary.
export function intervalProgress(xp,start,target){return Math.max(0,Math.min(99,Math.round((xp-start)/Math.max(1,target-start)*100)));}
export function robotModel(stats={}){
 stats=stats??{};
 const xp=count(stats.xp), reported=count(stats.level?.level);
 const current=ROBOT_LEVELS.find(l=>l.level===reported)??(xp===null?null:ROBOT_LEVELS.filter(l=>xp>=l.minXp).at(-1));
 const next=current?ROBOT_LEVELS.find(l=>l.level===current.level+1)??null:null;
 const max=current?.level===ROBOT_LEVELS.at(-1).level;
 const p=count(stats.level?.progressPercent);
 const progress=max?100:current&&next&&xp!==null?intervalProgress(xp,current.minXp,next.minXp):current&&next&&p!==null&&p<=100?Math.min(99,p):null;
 return {xp,current,next,max,progress,awaitingConfirmation:!!(next&&xp!==null&&xp>=next.minXp),remaining:next&&xp!==null?Math.max(0,next.minXp-xp):null,sessions:count(stats.totalSessions),perfect:count(stats.perfectSessions),levels:ROBOT_LEVELS.map(l=>({...l,state:!current?'unknown':l.level===current.level?'active':l.level<current.level?'unlocked':l.level===next?.level?'next':'locked'}))};
}
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const ROBOT_ART=Object.freeze(['assets/robot-rookie.svg?v=0.13.1','assets/robot-curious.svg?v=0.13.1','assets/robot-explorer.svg?v=0.13.1','assets/robot-ranger.svg?v=0.13.1','assets/robot-commander.svg?v=0.13.1','assets/robot-legend.svg?v=0.13.1']);
function form(level){const n=el('img','rl-robot-art');n.src=ROBOT_ART[level-1];n.alt='';n.decoding='async';return n;}

export function levelUp(before,after){
 const a=robotModel(before),b=robotModel(after);
 // Only explicit authoritative server levels, verified XP change and threshold crossing.
 const old=count(before?.level?.level),now=count(after?.level?.level);
 if(!a.current||!b.current||a.xp===null||b.xp===null||a.xp<a.current.minXp||old!==a.current.level||now!==b.current.level||now<=old||a.xp===null||b.xp===null||b.xp<=a.xp||a.xp>=b.current.minXp||b.xp<b.current.minXp)return null;
 return {from:a.current,to:b.current,xp:b.xp};
}
export function evolutionDetail(model,level){
 const l=model.levels.find(x=>x.level===level);if(!l)return null;
 const owned=l.state==='active'||l.state==='unlocked';
 const start=ROBOT_LEVELS.find(x=>x.level===level-1)?.minXp??0;
 const progress=owned?100:model.xp===null||l.state==='unknown'?null:intervalProgress(model.xp,start,l.minXp);
 return {...l,owned,start,progress,awaitingConfirmation:!owned&&model.xp!==null&&model.xp>=l.minXp,remaining:owned?0:model.xp===null?null:Math.max(0,l.minXp-model.xp)};
}
const stateLabel={active:'Robot aktif',unlocked:'Sudah terbuka',next:'Evolusi berikutnya',locked:'Terkunci',unknown:'Status belum tersedia'};
function progressBar(value,label){const track=el('div','rl-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label',label);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(value));const fill=el('span');fill.style.width=value+'%';track.append(fill);return track;}
let modalSerial=0;
function robotDialog({level,kicker,subtitle,celebration=false,anchor=null,onClose}){
 if(document.querySelector('dialog[open]')||(anchor&&!anchor.isConnected))return null;
 const opener=document.activeElement,route=location.hash,modal=el('dialog','rl-dialog');modal.dataset.level=String(level.level);if(celebration)modal.dataset.celebration='true';
 const headingId='rl-dialog-title-'+(++modalSerial);modal.setAttribute('aria-labelledby',headingId);
 const stage=el('div','rl-dialog-stage'),close=el('button','rl-dialog-close');close.type='button';close.setAttribute('aria-label',celebration?'Tutup perayaan evolusi':'Tutup detail robot');close.append(controlIcon('close'));
 const title=el('h2','',level.title);title.id=headingId;const description=el('p','rl-dialog-subtitle',subtitle);description.id=headingId+'-description';modal.setAttribute('aria-describedby',description.id);
 stage.append(el('p','rl-dialog-kicker',kicker),form(level.level),title,description);
 const body=el('div','rl-dialog-body');modal.append(close,stage,body);
 let navigating=false;const dismiss=()=>{if(modal.open)modal.close();};const onRoute=()=>{navigating=true;dismiss();};
 close.addEventListener('click',dismiss);modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
 window.addEventListener('hashchange',onRoute);
 modal.addEventListener('close',()=>{window.removeEventListener('hashchange',onRoute);modal.remove();if(!navigating&&location.hash===route){if(opener?.isConnected)opener.focus({preventScroll:true});onClose?.();}},{once:true});
 return {modal,body,dismiss,show(){document.body.append(modal);try{modal.showModal();modal.scrollTop=0;close.focus({preventScroll:true});return true;}catch{window.removeEventListener('hashchange',onRoute);modal.remove();return false;}}};
}
function dialogRow(label,value,tone){const row=el('div','rl-dialog-row'),v=el('strong','',value);if(tone)v.dataset.tone=tone;row.append(el('span','',label),v);return row;}
function dialogAction(label,action){const b=el('button','rl-go rl-dialog-action');b.type='button';b.append(el('span','',label),controlIcon('tick'));b.addEventListener('click',action);return b;}
function openRobotDetail(m,level,anchor){
 const d=evolutionDetail(m,level);if(!d)return;
 const panel=robotDialog({level:d,kicker:'LEVEL '+String(d.level).padStart(2,'0')+' · ROBOT COLLECTION',subtitle:d.note,anchor});if(!panel)return;
 panel.body.append(dialogRow('Status',stateLabel[d.state],d.state),dialogRow('Syarat evolusi',fmt(d.minXp)+' XP'));
 if(!d.owned&&m.xp!==null){panel.body.append(dialogRow('XP saat ini',fmt(m.xp)+' / '+fmt(d.minXp)+' XP'));if(d.progress!==null)panel.body.append(progressBar(d.progress,'Progres menuju '+d.title),el('p','rl-dialog-caption',d.awaitingConfirmation?'Menunggu konfirmasi level':d.state==='locked'&&m.xp<d.start?'Evolusi ini belum dimulai.':d.progress+'% · Level '+Math.max(1,d.level-1)+' → '+d.level));}
 const text=d.owned?(d.state==='active'?'Ini robot yang menemanimu sekarang.':'Robot ini sudah menjadi bagian dari koleksimu.'):d.awaitingConfirmation?'Target XP tercapai. Status robot menunggu konfirmasi sistem.':d.remaining===null?'Progres akan terlihat setelah data tersedia.':fmt(d.remaining)+' XP lagi untuk membuka robot ini.';
 const note=el('div','rl-dialog-note');note.append(controlIcon(d.owned?'check':'flag'),el('p','',text));panel.body.append(note,dialogAction('Kembali ke koleksi',panel.dismiss));panel.show();
}
export function showRobotLevelUp(change,{anchor=null,onClose}={}){
 if(!change?.to)return false;
 const panel=robotDialog({level:change.to,kicker:'EVOLUSI BARU TERBUKA',subtitle:change.to.level===6?'Kamu mencapai evolusi tertinggi!':'Robotmu naik level berkat perjalanan belajarmu.',celebration:true,anchor,onClose});if(!panel)return false;
 const step=el('div','rl-celebration-step');step.append(el('span','','Level '+change.from.level),controlIcon('arrow'),el('strong','','Level '+change.to.level));
 panel.body.append(step,dialogRow('Total XP',fmt(change.xp)+' XP'),el('p','rl-dialog-caption','Setiap usaha belajarmu berarti.'),dialogAction('Luar biasa!',panel.dismiss));return panel.show();
}

function stat(label,value,icon,tone){const n=el('div','rl-stat');n.dataset.tone=tone;const mark=el('span','rl-stat-icon');mark.append(controlIcon(icon));const copy=el('div','rl-stat-copy');copy.append(el('small','',label),el('strong','',fmt(value)));n.append(mark,copy);return n;}
export function renderRobotLab(profile,dashboard){
 const m=robotModel(dashboard?.stats),root=el('section','signature-robot');root.setAttribute('aria-label','Robot Lab');if(m.max)root.dataset.max='true';
 const header=el('header','rl-heading'),words=el('div');words.append(el('h1','','Robot belajarku'),el('p','rl-subtitle',m.max?'Koleksi robotmu lengkap. Terus belajar dan jelajahi hal baru.':'Belajar, kumpulkan XP, dan buka evolusi robotmu.'));header.append(words);
 root.append(header);
 const workspace=el('div','rl-workspace'),hero=el('section','rl-hero'),intro=el('div','rl-hero-copy');
 intro.append(el('p','rl-hero-kicker',m.max?'EVOLUSI TERTINGGI':'ROBOT AKTIF'),el('span','rl-level',m.current?'LEVEL '+m.current.level+' / '+ROBOT_LEVELS.length:'LEVEL BELUM TERSEDIA'),el('h2','',m.current?.title??'Robot belum tersedia'),el('p','rl-hero-note',m.max?'Enam evolusi lengkap! Terus jelajahi hal baru bersama robotmu.':m.current?'Robotmu tumbuh setiap kali kamu belajar.':'Informasi robot akan muncul saat data tersedia.'));
 const art=el('div','rl-stage');art.setAttribute('aria-hidden','true');art.append(el('span','rl-orbit rl-orbit-a'),el('span','rl-orbit rl-orbit-b'),el('span','rl-stage-grid'),el('span','rl-platform'));if(m.current)art.append(form(m.current.level));else art.append(controlIcon('robot'));const sparkle=el('span','rl-sparkle');sparkle.append(controlIcon('star'));art.append(sparkle);
 const stats=el('div','rl-stats');stats.append(stat('Sesi selesai',m.sessions,'book','blue'),stat('Sesi sempurna',m.perfect,'trophy','mint'));intro.append(stats);
 hero.append(intro,art);workspace.append(hero);
 const progress=el('section','rl-progress');const title=el('div','rl-panel-head');title.append(el('h2','','Perkembangan robot'),controlIcon('flame'));progress.append(title);
 const total=el('div','rl-total');total.append(el('strong','',fmt(m.xp)),el('span','','XP'));progress.append(total,el('p','rl-progress-label',m.max?'Level maksimum tercapai':m.next?'Menuju Level '+m.next.level+' · '+m.next.title:'Data progres belum tersedia'));
 if(m.progress!==null){const caption=el('div','rl-progress-steps');caption.append(el('span','',m.max?'Semua evolusi terbuka':m.current?'Level '+m.current.level+' → '+(m.next?.level??m.current.level):'Progres'),el('strong','',m.progress+'%'));progress.append(caption,progressBar(m.progress,'Progres level robot'));const labels=el('div','rl-track-labels');labels.append(el('span','',m.max?'Koleksi lengkap':m.current?fmt(m.current.minXp)+' XP':'Progres'),el('strong','',m.max?'6 / 6 terbuka':m.next?fmt(m.next.minXp)+' XP':m.progress+'%'));progress.append(labels);}
 const note=el('p','rl-next-note');note.append(controlIcon(m.max?'trophy':'flag'),el('span','',m.max?'Hebat! Tetap belajar dan kumpulkan XP tanpa target level baru.':m.awaitingConfirmation?'Target XP tercapai. Menunggu konfirmasi level.':m.remaining!==null?fmt(m.remaining)+' XP lagi untuk evolusi berikutnya.':'Progres akan diperbarui dari hasil belajar.'));progress.append(note);
 const go=el('button','rl-go');go.type='button';go.append(el('span','','Lanjut belajar'),controlIcon('arrow'));go.addEventListener('click',()=>{location.hash='/'+profile.id+'/home';});progress.append(go);workspace.append(progress);root.append(workspace);
 const collection=el('section','rl-collection'),head=el('div','rl-collection-head'),copy=el('div');copy.append(el('h2','','Koleksi evolusi robot'),el('p','','Ketuk robot untuk melihat detail evolusinya.'));head.append(copy,el('span','rl-collection-count',m.current?m.current.level+' / '+ROBOT_LEVELS.length+' terbuka':'Status belum tersedia'));collection.append(head);
 const list=el('ol','rl-levels');for(const l of m.levels){const item=el('li','rl-evolution');item.dataset.state=l.state;if(l.state==='active')item.dataset.current='true';const pic=el('span','rl-evolution-art');pic.append(form(l.level));const detail=el('span','rl-evolution-copy');detail.append(el('small','rl-evolution-level','LEVEL '+l.level),el('strong','rl-card-title',l.title),el('span','rl-card-note',l.note),el('span','rl-requirement',fmt(l.minXp)+' XP'));const status=el('span','rl-state',l.state==='active'?'Aktif':l.state==='unlocked'?'Terbuka':l.state==='next'?(m.awaitingConfirmation?'Menunggu konfirmasi':m.remaining===null?'Evolusi berikutnya':'Berikutnya · '+fmt(m.remaining)+' XP lagi'):l.state==='locked'?'Terkunci':'Belum diketahui');if(l.state==='active'||l.state==='unlocked')status.prepend(controlIcon('check'));else if(l.state==='next')status.prepend(controlIcon('flag'));else if(l.state==='locked')status.prepend(controlIcon('info'));const trigger=el('button','rl-card-button');trigger.type='button';trigger.setAttribute('aria-label','Lihat detail Level '+l.level+' — '+l.title+' — '+stateLabel[l.state]);if(l.state==='active')trigger.setAttribute('aria-current','step');trigger.setAttribute('aria-haspopup','dialog');const arrow=controlIcon('chevron','rl-card-chevron');trigger.append(pic,detail,status,arrow);trigger.addEventListener('click',()=>openRobotDetail(m,l.level,trigger));item.append(trigger);list.append(item);}collection.append(list);root.append(collection);
 return root;
}
