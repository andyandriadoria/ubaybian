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
export function robotModel(stats={}){
 stats=stats??{};
 const xp=count(stats.xp), reported=count(stats.level?.level);
 const current=ROBOT_LEVELS.find(l=>l.level===reported)??(xp===null?null:ROBOT_LEVELS.filter(l=>xp>=l.minXp).at(-1));
 const next=current?ROBOT_LEVELS.find(l=>l.level===current.level+1)??null:null;
 const max=current?.level===ROBOT_LEVELS.at(-1).level;
 const p=count(stats.level?.progressPercent);
 const progress=max?100:current&&next&&xp!==null?Math.round(Math.max(0,Math.min(100,(xp-current.minXp)/(next.minXp-current.minXp)*100))):p!==null&&p<=100?p:null;
 return {xp,current,next,max,progress,remaining:next&&xp!==null?Math.max(0,next.minXp-xp):null,sessions:count(stats.totalSessions),perfect:count(stats.perfectSessions),levels:ROBOT_LEVELS.map(l=>({...l,state:!current?'unknown':l.level===current.level?'active':l.level<current.level?'unlocked':l.level===next?.level?'next':'locked'}))};
}
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const ROBOT_ART=Object.freeze(['assets/robot-rookie.svg?v=0.13.1','assets/robot-curious.svg?v=0.13.1','assets/robot-explorer.svg?v=0.13.1','assets/robot-ranger.svg?v=0.13.1','assets/robot-commander.svg?v=0.13.1','assets/robot-legend.svg?v=0.13.1']);
function form(level){const n=el('img','rl-robot-art');n.src=ROBOT_ART[level-1];n.alt='';n.decoding='async';return n;}
function stat(label,value,icon,tone){const n=el('div','rl-stat');n.dataset.tone=tone;const mark=el('span','rl-stat-icon');mark.append(controlIcon(icon));const copy=el('div','rl-stat-copy');copy.append(el('small','',label),el('strong','',fmt(value)));n.append(mark,copy);return n;}
export function renderRobotLab(profile,dashboard){
 const m=robotModel(dashboard?.stats),root=el('section','signature-robot');root.setAttribute('aria-label','Robot Lab');
 const header=el('header','rl-heading'),words=el('div');words.append(el('h1','','Robot belajarku'),el('p','rl-subtitle','Belajar, kumpulkan XP, dan buka evolusi robotmu.'));header.append(words);
 root.append(header);
 const workspace=el('div','rl-workspace'),hero=el('section','rl-hero'),intro=el('div','rl-hero-copy');
 intro.append(el('p','rl-hero-kicker',m.max?'EVOLUSI TERTINGGI':'ROBOT AKTIF'),el('span','rl-level',m.current?'LEVEL '+m.current.level+' / '+ROBOT_LEVELS.length:'LEVEL BELUM TERSEDIA'),el('h2','',m.current?.title??'Robot belum tersedia'),el('p','rl-hero-note',m.max?'Kamu sudah mencapai evolusi tertinggi. Terus belajar dan kumpulkan XP!':m.current?'Robotmu tumbuh setiap kali kamu belajar.':'Informasi robot akan muncul saat data tersedia.'));
 const art=el('div','rl-stage');art.setAttribute('aria-hidden','true');art.append(el('span','rl-orbit rl-orbit-a'),el('span','rl-orbit rl-orbit-b'),el('span','rl-stage-grid'),el('span','rl-platform'));if(m.current)art.append(form(m.current.level));else art.append(controlIcon('robot'));const sparkle=el('span','rl-sparkle');sparkle.append(controlIcon('star'));art.append(sparkle);
 const stats=el('div','rl-stats');stats.append(stat('Sesi selesai',m.sessions,'book','blue'),stat('Sesi sempurna',m.perfect,'trophy','mint'));intro.append(stats);
 hero.append(intro,art);workspace.append(hero);
 const progress=el('section','rl-progress');const title=el('div','rl-panel-head');title.append(el('h2','','Perkembangan robot'),controlIcon('flame'));progress.append(title);
 const total=el('div','rl-total');total.append(el('strong','',fmt(m.xp)),el('span','','XP'));progress.append(total,el('p','rl-progress-label',m.max?'Level maksimum tercapai':m.next?'Menuju Level '+m.next.level+' · '+m.next.title:'Data progres belum tersedia'));
 if(m.progress!==null){const track=el('div','rl-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label','Progres level robot');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(m.progress));const fill=el('span');fill.style.width=m.progress+'%';track.append(fill);progress.append(track);const labels=el('div','rl-track-labels');labels.append(el('span','',m.current?fmt(m.current.minXp)+' XP':'Progres'),el('strong','',m.max?'100%':m.next?fmt(m.next.minXp)+' XP':m.progress+'%'));progress.append(labels);}
 const note=el('p','rl-next-note');note.append(controlIcon(m.max?'trophy':'flag'),el('span','',m.max?'Hebat! Semua evolusi sudah terbuka.':m.remaining!==null?fmt(m.remaining)+' XP lagi untuk evolusi berikutnya.':'Progres akan diperbarui dari hasil belajar.'));progress.append(note);
 const go=el('button','rl-go');go.type='button';go.append(el('span','','Lanjut belajar'),controlIcon('arrow'));go.addEventListener('click',()=>{location.hash='/'+profile.id+'/home';});progress.append(go);workspace.append(progress);root.append(workspace);
 const collection=el('section','rl-collection'),head=el('div','rl-collection-head'),copy=el('div');copy.append(el('h2','','Koleksi evolusi robot'),el('p','','Enam bentuk robot, satu perjalanan belajar.'));head.append(copy,el('span','rl-collection-count',m.current?m.current.level+' / '+ROBOT_LEVELS.length+' terbuka':'Status belum tersedia'));collection.append(head);
 const list=el('ol','rl-levels');for(const l of m.levels){const item=el('li','rl-evolution');item.dataset.state=l.state;if(l.state==='active')item.setAttribute('aria-current','step');const pic=el('div','rl-evolution-art');pic.append(form(l.level));const detail=el('div','rl-evolution-copy');detail.append(el('small','rl-evolution-level','LEVEL '+l.level),el('h3','',l.title),el('p','',l.note),el('span','rl-requirement',fmt(l.minXp)+' XP'));const status=el('span','rl-state',l.state==='active'?'Aktif':l.state==='unlocked'?'Terbuka':l.state==='next'?(m.remaining===null?'Evolusi berikutnya':'Berikutnya · '+fmt(m.remaining)+' XP lagi'):l.state==='locked'?'Terkunci':'Belum diketahui');if(l.state==='active'||l.state==='unlocked')status.prepend(controlIcon('check'));else if(l.state==='next')status.prepend(controlIcon('flag'));else if(l.state==='locked')status.prepend(controlIcon('info'));item.append(pic,detail,status);list.append(item);}collection.append(list);root.append(collection);
 return root;
}
