import {showSignatureLoading,showSignatureError,clearSignatureLoading,arriveSignature,awaitRead} from './signature-transition.js?v=0.20.0';
import {renderArcadeHub} from './arcade-hub.js?v=0.20.0';
import {reviewProgress,reviewInstruction,reviewOutcome,reviewRecovery,reviewAnswer,reviewQueueCount,reviewQueueStatus} from './review-learning.js?v=0.20.0';
import {renderRobotLab} from './robot-lab.js?v=0.20.0';
import {renderSignatureReport} from './signature-report.js?v=0.12.5';
import {subjectIllustration,signatureIcon,orbitArt} from './signature-icons.js?v=0.20.0';
import {controlIcon,setActionContent} from './signature-ui.js?v=0.11.4';
import {examAvailable,launchExam,guardExamNavigation,examInProgress} from './assessment.js?v=0.20.0';
import {captureAchievementBaseline,celebrateSessionAchievements} from './badge-showcase.js?v=0.20.0';
import {createCompanion,updateCompanion} from './learning-companion.js?v=0.11.7';
import {profiles,findProfile} from './profiles.js';
import {apiBase,backendEnabled} from './config.js';
import {createApiClient,ApiError} from './api.js?v=0.20.0';
import {answerAttempt} from './quiz.js?v=0.20.0';

const main=document.querySelector('#main');
const switchButton=document.querySelector('#switch-profile');
const profileNav=document.querySelector('#profile-nav');
const navHome=document.querySelector('#nav-home');
const navReport=document.querySelector('#nav-report');
const navRobot=document.querySelector('#nav-robot');
const preferenceKey='ubaybian:last-profile:v1';
const api=backendEnabled?createApiClient(apiBase):null;
let viewToken=0;
let activeQuiz=null;


function preference(value){
 try{if(value===undefined)return localStorage.getItem(preferenceKey);if(value===null)localStorage.removeItem(preferenceKey);else localStorage.setItem(preferenceKey,value);}catch{/* Storage preference is optional. */}
 return null;
}
function element(tag,attrs={},children=[]){
 const el=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs)){
  if(value===undefined||value===null)continue;
  if(key==='class')el.className=value;
  else if(key==='text')el.textContent=value;
  else if(key==='htmlFor')el.htmlFor=value;
  else if(key==='disabled')el.disabled=Boolean(value);
  else if(key==='hidden')el.hidden=Boolean(value);
  else el.setAttribute(key,value);
 }
 for(const child of children)if(child)el.append(child);
 return el;
}
const text=(tag,value,cls)=>element(tag,{text:value,...(cls?{class:cls}:{})});
function button(label,cls,action){const el=text('button',label,cls);el.type='button';if(action)el.addEventListener('click',action);return el;}
function formatNumber(value){return new Intl.NumberFormat('id-ID').format(Number(value)||0);}
function formatDate(timestamp){return new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).format(new Date(timestamp));}
function subjectTuple(profile,id){return profile.subjects.find((subject)=>subject[0]===id)||profile.subjects[0];}
function subjectName(profile,id){return subjectTuple(profile,id)?.[1]||id||'Pelajaran';}
function errorMessage(error){
 if(error instanceof ApiError){if(error.status===401||error.status===403)return `Sesi keluarga perlu diaktifkan lagi. [${error.code}]`;return error.message;}
 return 'Layanan belajar belum bisa dibuka. Coba lagi sebentar.';
}
function routeState(){
 const parts=location.hash.replace(/^#\/?/,'').split('/').filter(Boolean);
 const profile=findProfile(parts[0]);
 if(!profile)return {page:'profiles',profile:null};
 const page=['report','robot','arcade'].includes(parts[1])?parts[1]:'home';
 return {page,profile};
}
function chooseProfile(id){
 if(!findProfile(id))return;
 preference(id);location.hash=`/${id}/home`;
}
function navTo(page){const state=routeState();if(state.profile)location.hash=`/${state.profile.id}/${page}`;}
function setTopbar(profile,page){
 document.body.dataset.profile=profile?.id||'';
 document.body.classList.toggle('signature-profile',!profile&&page==='profiles');
 if(profileNav)profileNav.hidden=!profile;
 if(switchButton)switchButton.hidden=!profile;
 [[navHome,'home'],[navReport,'report'],[navRobot,'robot']].forEach(([node,id])=>{if(node){node.classList.toggle('active',page===id);if(profile&&page===id)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');}});
}

function showProfiles(){
 setTopbar(null,'profiles');
 document.body.classList.remove('adventure-home','adventure-shell');
 document.title='Pilih profil · UbayBian';
 const heading=element('header',{class:'sp-heading'},[
  text('p','YOUR LEARNING ADVENTURE','sp-kicker'),
  element('h1',{id:'sp-title',text:'Siapa yang mau belajar?'}),
  text('p','Pilih kartumu untuk memulai petualangan belajar.','sp-subtitle')
 ]);
 const grid=element('div',{class:'sp-grid'});
 const statusText=text('span','Ruang belajar pribadi · Progres tersimpan terpisah.');
 const status=element('p',{class:'sp-status',role:'status','aria-live':'polite','aria-atomic':'true'},[element('span',{class:'sp-status-mark','aria-hidden':'true'},[controlIcon('check','sig-icon')]),statusText]);
 const scene=element('section',{class:'sp-scene','aria-labelledby':'sp-title'},[heading,grid,status]);
 let entering=false;
 const cards=[];
 for(const profile of profiles){
  const card=element('button',{class:'sp-card',type:'button','data-child':profile.id,'aria-label':'Masuk sebagai '+profile.name+', Grade '+profile.grade});
  const poses=profile.id==='bian'?{happy:'assets/companion-bian-happy.svg',celebrate:'assets/companion-bian-celebrate.svg'}:{happy:'assets/companion-ubay-happy.svg',celebrate:'assets/companion-ubay-celebrate.svg'};
  const robot=element('img',{class:'sp-robot',src:robotAsset(profile),alt:'',width:240,height:240});
  for(const src of Object.values(poses)){const preload=new Image();preload.src=src;}
  const art=element('span',{class:'sp-art','aria-hidden':'true'},[text('span',profile.id==='ubay'?'COSMIC SPIDER BOT':'COSMIC SCOUT','sp-index'),text('span','✦','sp-spark'),element('span',{class:'sp-platform'}),robot]);
  const identity=element('span',{class:'sp-identity'},[element('span',{},[text('strong',profile.name,'sp-name'),text('span',profile.level,'sp-level')]),text('span','Grade '+profile.grade,'sp-grade')]);
  const welcome=profile.id==='ubay'?'Ready for your next challenge?':'Ready for a fun adventure?';
  const message=text('span',welcome,'sp-message');
  card.append(art,element('span',{class:'sp-copy'},[identity,message]));
  let hovered=false,focused=false;
  const react=()=>{if(entering)return;const active=hovered||focused;card.dataset.active=String(active);const src=active?poses.happy:robotAsset(profile);if(robot.getAttribute('src')!==src)robot.src=src;message.textContent=active?'Hi, '+profile.name+'! Ready to learn?':welcome;};
  card.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hovered=true;react();}});
  card.addEventListener('pointerleave',()=>{hovered=false;react();});
  card.addEventListener('focus',()=>{focused=true;react();});
  card.addEventListener('blur',()=>{focused=false;react();});
  card.addEventListener('click',()=>{
   if(entering)return;
   entering=true;scene.dataset.entering='true';card.dataset.selected='true';
   cards.forEach(item=>item.setAttribute('aria-disabled','true'));
   robot.src=poses.celebrate;message.textContent='Great to see you, '+profile.name+'!';
   statusText.textContent='Menyiapkan ruang belajar '+profile.name+'…';
   const originalHash=location.hash;
   const go=()=>{if(scene.isConnected&&location.hash===originalHash&&!document.querySelector('#logout-family')?.disabled)chooseProfile(profile.id);};
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)go();else setTimeout(go,420);
  });
  cards.push(card);grid.append(card);
 }
 main.replaceChildren(scene);
 window.scrollTo({top:0,behavior:'instant'});
 main.focus({preventScroll:true});
}

function badgeList(profile,dashboard,signature=false){
 const box=element('section',{class:'badge-card'});
 box.append(element('div',{class:'badge-title'},[signature ? signatureIcon('award') : text('span','🏅','icon'),text('span','Badges')]));
 const list=element('div',{class:'badge-list'});
 const badges=dashboard.badges||[];
 if(!badges.length)list.append(text('div',signature?'Belum ada badge. Selesaikan latihan pertama!':'Belum ada badge. Selesaikan latihan pertama! 💪','badge-empty'));
 for(const item of badges.slice(0,6)){
  const name=item.subjectId?`${subjectName(profile,item.subjectId)} Master`:item.name;
  list.append(element('div',{class:'badge-chip'},[text('span',item.emoji||'🏅','emoji'),element('div',{class:'badge-text'},[text('span',name,'badge-name'),text('span',item.description||'Achievement terbuka.','badge-desc')])]));
 }
 box.append(list);
 if(badges.length>6)box.append(text('p',`+${badges.length-6} badge lainnya`,'badge-more'));
 return box;
}

function sidebar(profile,dashboard,signature=false){
 const stats=dashboard.stats;
 const aside=element('aside',{class:'side-menu'});
 const profileCard=element('section',{class:`side-profile ${profile.color}`},[
  signature ? element('span',{class:'profile-avatar'},[element('img',{src:robotAsset(profile),alt:''})]) : text('span',profile.icon,'profile-avatar'),
  element('div',{class:'profile-info'},[text('h2',profile.name),text('p',`Grade ${profile.grade} · ${profile.level}`)]),
  element('div',{class:'xp-badge'},[
   signature ? signatureMetric('xp-main','star','Total XP',stats.xp) : text('span',`${stats.level.emoji} ${formatNumber(stats.xp)} XP`,'xp-main'),
   signature ? signatureMetric('coin-main','coin','Coins',stats.coins) : text('span',`🪙 ${formatNumber(stats.coins)} coins`,'coin-main'),
   signature ? null : text('span',`Lv. ${stats.level.level} · ${stats.level.title}`,'xp-level'),
  ]),
 ]);
 if(signature){
  const level=stats.level;
  const percent=level.nextXp?Math.max(0,Math.min(100,Number(level.progressPercent)||0)):100;
  const progress=element('div',{class:'signature-level-progress'},[
   element('div',{class:'signature-level-heading'},[element('span',{class:'signature-level-number'},[text('small','LEVEL'),text('strong',String(level.level))]),element('div',{class:'signature-level-copy'},[text('span','Rank saat ini','signature-level-label'),text('strong',level.title)])]),
   element('div',{class:'signature-level-track',role:'progressbar','aria-label':'Progres level robot','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(percent)},[
    element('span',{style:`width:${percent}%`})
   ]),
   element('div',{class:'signature-level-caption'},[
    text('span',level.nextXp?`${formatNumber(Math.max(0,Number(level.nextXp)-Number(stats.xp)))} XP menuju Level ${Number(level.level)+1}`:'Level maksimum'),
    text('span',level.nextXp?`${Math.round(percent)}%`:'100%')
   ])
  ]);
  profileCard.append(progress);
 }
 aside.append(profileCard);
 const reviewTile=element('div',{class:'side-tile review-tile'},[text('span','🔁','side-tile-icon'),element('div',{},[text('div','Review','side-tile-text'),text('div',stats.reviewTotal?`${stats.reviewTotal} soal perlu diulang`:'Semua aman untuk sekarang','side-tile-sub')])]);
 const arcade=element('section',{class:'arcade-feature arcade-home-tile','aria-label':'UbayBian Arcade'},[
  element('span',{class:'af-copy'},[text('span','UBAYBIAN ARCADE','af-kicker'),text('strong','Arcade','af-title'),text('span','Play. Think. Level up.','af-description')]),
  element('img',{src:'assets/arcade-controller.svg?v=0.20.0',class:'af-art',alt:'',width:'240',height:'170'})
 ]);
 const enterArcade=element('button',{type:'button',class:'af-cta','aria-label':'Enter Arcade'},[controlIcon('play'),text('span','Enter Arcade'),controlIcon('arrow')]);
 enterArcade.addEventListener('click',()=>navTo('arcade'));arcade.append(enterArcade);aside.append(arcade,badgeList(profile,dashboard,signature));
 const rewards=element('div',{class:'side-tile coming-soon'},[text('span','🎁','side-tile-icon'),element('div',{},[text('div','Reward Shop','side-tile-text'),text('div','Tahap berikutnya','side-tile-sub')])]);
 if(signature){
  const activity = element('section',{class:'signature-activities'},[text('h2','Aktivitas lainnya')]);
  for(const [tile,icon] of [[reviewTile,'review'],[rewards,'gift']]){
   tile.querySelector('.side-tile-icon').replaceChildren(signatureIcon(icon));
   tile.append(controlIcon('chevron','sig-icon sig-tile-chevron'));
   activity.append(tile);
  }
  aside.append(activity);
 }else aside.append(reviewTile,rewards);
 return aside;
}

function robotAsset(profile){return profile.id==='bian'?'assets/bian-cosmic-scout.svg?v=0.10.5':'assets/ubay-cosmic-spider-bot.svg?v=0.10.5';}
function signatureMetric(cls,icon,label,value){return element('span',{class:cls},[element('span',{class:'signature-metric-label'},[signatureIcon(icon),text('span',label)]),text('strong',formatNumber(value))]);}
function learningLayout(profile,dashboard,content){
 const signature=content.classList.contains('home-screen');
 const side=sidebar(profile,dashboard,signature);
 const column=element('section',{class:'main-col'},[content]);
 return element('div',{class:signature?'app-main-grid signature-layout':'app-main-grid'},signature?[column,side]:[side,column]);
}

function subjectStat(dashboard,subjectId){return (dashboard.subjects||[]).find((item)=>item.subjectId===subjectId)||{attempted:0,correct:0,review:0};}

function homeSessionIcon(value) {
 const ns = 'http://www.w3.org/2000/svg';
 const svg = document.createElementNS(ns, 'svg');
 svg.setAttribute('viewBox', '0 0 24 24');
 svg.setAttribute('width', '24');
 svg.setAttribute('height', '24');
 svg.setAttribute('fill', 'none');
 svg.setAttribute('stroke', 'currentColor');
 svg.setAttribute('stroke-width', '1.8');
 svg.setAttribute('stroke-linecap', 'round');
 svg.setAttribute('stroke-linejoin', 'round');
 svg.setAttribute('aria-hidden', 'true');
 const paths = value === '5' ? ['M13 2 3 14h8l-1 8 11-12h-8l1-8Z'] :
  value === '10' ? ['M12 7v14','M12 7C9 4 5 4 2 5v14c4-1 7 0 10 2 3-2 6-3 10-2V5c-3-1-7-1-10 2Z'] :
  ['M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3','M9 2h6v5H9z','m8 14 3 3 5-6'];
 for (const d of paths) {
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d); svg.append(path);
 }
 return svg;
}

function homeChoice(group, value, label, icon) {
 const radio = element('input', {type:'radio', name:group, value});
 const card = element('label', {class:'home-choice', 'data-choice':value}, [radio]);
 if (group === 'subject') card.append(element('span', {class:'home-choice-icon','aria-hidden':'true'},[subjectIllustration(value)]));
 if (group === 'session') {
  const [name, count] = label.split(' · ');
  card.append(element('span', {class:'home-session-icon'}, [homeSessionIcon(value)]));
  card.append(text('span', name, 'home-choice-name'));
  if (count) card.append(element('span', {class:'home-choice-count'}, [
   text('strong', count.split(' ')[0]), text('span', ' soal')
  ]));
  const description = value === 'exam' ? 'Uji pemahaman' : value === '5' ? 'Latihan singkat' : 'Perdalam materi';
  card.append(text('span', description, 'home-choice-description'));
 } else {
  card.append(text('span', label, 'home-choice-name'));
 }
 card.append(element('span',{class:'sig-selection-mark','aria-hidden':'true'},[controlIcon('tick')]));
 return card;
}

function homeContent(profile, dashboard) {
 const wrapper = element('div', {class:'home-screen'});
 const stats = dashboard.stats;
 const hero = element('header', {class:'home-welcome'}, [
  element('div', {class:'signature-hero-copy'}, [
   text('span','RUANG BELAJAR KAMU','signature-kicker'),
   element('h1',{},[document.createTextNode('Belajar hari ini, '),text('span',`${profile.name}!`,'signature-greeting-name')]),
   text('p','Siap untuk sesi belajar berikutnya?','signature-hero-subtitle'),
   element('div', {class:'home-welcome-stats'}, [
    element('span',{},[signatureIcon('flame'),text('span',`${stats.streak.current} hari berturut-turut`)]),
    element('span',{},[signatureIcon('check'),text('span',`${formatNumber(stats.totalSessions)} sesi selesai`)])
   ])
  ]),
  element('div', {class:'home-mascot', 'aria-hidden':'true'}, [
   element('div',{class:'signature-orbit'},[orbitArt()]),
   element('img',{src:robotAsset(profile),alt:'',width:178,height:178})
  ])
 ]);
 const panel = element('form', {class:'home-setup'});
 const subjects = element('fieldset', {}, [element('legend',{},[text('span','1','signature-step'),text('span','Pilih pelajaran')])]);
 const cards = element('div', {class:'home-subjects'});
 for (const [id, name, icon] of profile.subjects) {
  const label = /^(PAI|PAIBP)$/.test(name) ? name : name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  cards.append(homeChoice('subject', id, label, id === 'pancasila' ? '🇮🇩' : icon));
 }
 subjects.append(cards);
 const sessions = element('fieldset', {hidden:true}, [element('legend',{},[text('span','2','signature-step'),text('span','Pilih sesi')])]);
 const modes = element('div', {class:'home-modes'});
 const assessment = homeChoice('session', 'exam', 'Assessment · 30 soal');
 modes.append(homeChoice('session', '5', 'Quick Practice · 5 soal'), homeChoice('session', '10', 'Practice · 10 soal'), assessment);
 sessions.append(modes);

 const start = element('button', {type:'submit', class:'home-start sig-button sig-button-primary sig-play-button', hidden:true});
 const status = element('p', {class:'home-status', role:'status'});
 const review = button('', 'home-review sig-button sig-button-secondary', () => begin(true));
 review.hidden = true;
 const rules = element('details', {class:'home-rewards', hidden:true}, [
  element('summary', {}, [signatureIcon('gift'), text('span', 'Reward sesi'),controlIcon('chevron-down','sig-icon sig-reward-chevron')]),
  element('div', {class:'rules-strip'})
 ]);
 const selectionSubject = text('strong', '', 'home-selection-subject');
 const selectionSession = text('span', '', 'home-selection-session');
 const selection = element('div', {class:'home-selection', hidden:true, 'aria-live':'polite'}, [
  text('span', 'Sesi yang dipilih', 'home-selection-label'), selectionSubject, selectionSession
 ]);
 const actions = element('div', {class:'home-actions', hidden:true}, [
  selection, element('div', {class:'home-action-buttons'}, [rules, review, start])
 ]);
 panel.append(subjects, sessions, actions, status);
 wrapper.append(hero, panel);

 const subject = panel.elements.namedItem('subject');
 const session = panel.elements.namedItem('session');
 const reviewCount = () => Math.min(5, subjectStat(dashboard, subject.value).review);
 function refresh() {
  const hasSession = Boolean(session.value);
  start.hidden = !hasSession;
  selection.hidden = !hasSession;
  if (hasSession) {
   const card = panel.querySelector('input[name="session"]:checked').parentElement;
   const label = card.querySelector('.home-choice-name').textContent;
   const count = card.querySelector('.home-choice-count').textContent;
   selectionSubject.textContent = panel.querySelector('input[name="subject"]:checked').parentElement.querySelector('.home-choice-name').textContent;
   selectionSession.textContent = `${label} · ${count}`;
   setActionContent(start,`Mulai ${label}`,'play',{trailing:true,well:true});
  }
  rules.hidden = !hasSession;
  if (!hasSession) rules.open = false;
  review.hidden = !subject.value || !reviewCount() || session.value === 'exam';
  setActionContent(review,`Review ${reviewCount()} soal`,'review');
  review.title = 'Ulangi soal yang sebelumnya salah atau dilewati pada pelajaran ini';
  review.setAttribute('aria-label',`Review hingga ${reviewCount()} soal yang sebelumnya salah atau dilewati`);
  actions.hidden = start.hidden && review.hidden;
 }
 panel.addEventListener('change', (event) => {
  if (event.target.name === 'subject') {
   sessions.hidden = false;
   assessment.hidden = !examAvailable(profile, subject.value);
   for (const option of session) option.checked = false;
  }
  status.textContent = '';
  rules.open = false;
  refresh();
 });
 async function begin(isReview) {
  if (subjects.disabled || !subject.value || (!isReview && !session.value)) return;
  subjects.disabled = sessions.disabled = start.disabled = review.disabled = true;
  try {
   if (!isReview && session.value === 'exam') {
    await launchExam(profile, subject.value, start, status);
   } else {
    const settings = {subjectId:subject.value, limit:isReview ? 5 : Number(session.value), mode:isReview ? 'review' : 'normal'};
    await startQuizFromHome(profile, dashboard, settings, isReview ? review : start, status);
   }
  } finally {
   subjects.disabled = sessions.disabled = start.disabled = review.disabled = false;
  }
 }
 panel.addEventListener('submit', (event) => { event.preventDefault(); begin(false); });
 return wrapper;
}

async function startQuizFromHome(profile,dashboard,settings,startButton,status,onReady=null){
 const token=++viewToken,route=location.hash;
 startButton.disabled=true;status.textContent='';
 const old=[...startButton.childNodes];startButton.textContent='Menyiapkan…';startButton.setAttribute('aria-busy','true');
 try{
  const achievementBaseline=await captureAchievementBaseline(profile.id);
  if(token!==viewToken||location.hash!==route||!startButton.isConnected)return false;
  const session=await api.startQuiz({profileId:profile.id,...settings});
  if(token!==viewToken||location.hash!==route||!startButton.isConnected)return false;
  onReady?.();
  activeQuiz={profile,dashboard,settings,session,achievementBaseline,correct:0,skipped:0,answerHistory:[],locked:false,lastResult:null};
  renderQuiz();return true;
 }catch(error){if(token!==viewToken)return false;startButton.disabled=false;startButton.replaceChildren(...old);startButton.removeAttribute('aria-busy');status.textContent=errorMessage(error);return false;}
}

document.addEventListener('ubaybian:start-review',event=>{
 const d=event.detail,route=routeState();if(!d||typeof d.resolve!=='function'||route.profile?.id!==d.profileId||!['home','report'].includes(route.page)||activeQuiz||examInProgress()||!d.button?.isConnected||!findProfile(d.profileId)?.subjects.some(s=>s[0]===d.subjectId))return;
 event.preventDefault();
 const profile=route.profile;
 startQuizFromHome(profile,d.dashboard,{subjectId:d.subjectId,limit:5,mode:'review'},d.button,d.status,()=>{d.onReady();history.replaceState(null,'','#/'+profile.id+'/home');}).then(d.resolve,()=>d.resolve(false));
});
function progressNode(session,answered=false,isReview=false){
 const current=Math.max(1,Number(session.progress.current)||1),total=Math.max(1,Number(session.progress.total)||1);
 const done=Math.min(total,answered?current:current-1),pct=Math.round(done/total*100);
 const rp=isReview?reviewProgress(total,current,answered):null;
 const track=element('div',{class:'learn-progress-track',role:'progressbar','aria-label':'Progres sesi','aria-valuemin':0,'aria-valuemax':total,'aria-valuenow':done});
 for(let n=1;n<=total;n++)track.append(element('span',{class:n<=done?'done':n===current?'current':''}));
 return element('div',{class:'learn-progress'},[element('div',{class:'learn-progress-caption'},[text('span',isReview?'Perjalanan Review':'Progres sesi'),text('span',rp?rp.done+' dari '+rp.total+' soal selesai':pct+'% selesai')]),track]);
}
function requestQuizExit(){
 const state=activeQuiz;if(!state||state.nodes?.card?.querySelector('dialog[open]'))return;
 if(state.locked&&!state.lastResult)return;
 const opener=document.activeElement,dialog=element('dialog',{class:'learn-exit-dialog','aria-labelledby':'learn-exit-title'});
 const keep=button('Lanjut belajar','sig-button sig-button-primary',()=>dialog.close());
 const leave=button('Keluar sesi','sig-button sig-button-secondary',()=>{dialog.close();activeQuiz=null;renderHome(state.profile);});
 dialog.append(element('h2',{id:'learn-exit-title',text:'Keluar dari sesi belajar?'}),text('p','Sesi ini tidak dapat dilanjutkan dari posisi yang sama. Jawaban yang sudah dikirim tetap tercatat oleh sistem.'),element('div',{class:'learn-exit-actions'},[leave,keep]));
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});
 state.nodes.card.append(dialog);dialog.showModal();keep.focus();
}
function learningSubjectName(name){return /^(PAI|PAIBP)$/.test(name)?name:name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());}
function learningTopbar(profile,action){
 const brand=element('div',{class:'learn-brand'},[element('img',{src:'assets/ubaybian-signature-mark.svg',alt:'',width:42,height:42}),element('div',{},[element('span',{class:'learn-wordmark'},[text('span','ubay'),text('b','bian')]),text('small','LEARN · PLAY · GROW')])]);
 return element('header',{class:'learn-topbar'},[brand,element('div',{class:'learn-profile'},[element('img',{src:robotAsset(profile),alt:'',width:34,height:34}),element('div',{},[text('strong',profile.name),text('small','Grade '+profile.grade)])]),action]);
}
function learningPrompt(question,panel){
 const prompt=String(question.prompt||'');
 // Existing quiz API embeds published stimulus in a snapshot prompt.
 const parts=prompt.split('\n\n');
 let title='',body='',questionText=prompt,context='';
 if(parts.length>=2&&parts[0].startsWith('📖 ')){
  title=parts.shift().slice(3).trim();questionText=parts.pop();
  if(/^Question \d+ of \d+$/.test(parts.at(-1)||''))context=parts.pop();
  body=parts.join('\n\n');
 }
 if(title){
  const passage=element('section',{class:'learn-stimulus','aria-label':'Bacaan soal'},[element('div',{class:'learn-stimulus-heading'},[controlIcon('info'),text('strong',title),context?text('small',context):null])]);
  if(body)passage.append(text('div',body,'learn-stimulus-text'));
  panel.append(passage);
 }
 panel.append(element('h2',{id:'learn-question-title',class:'learn-question-text',tabindex:'-1',text:questionText}));
}

function reviewFeedbackContent(question,result,submitted){
 const content=element('div',{class:'review-feedback-detail'});
 const kind=result.skipped?'skipped':result.correct?'correct':'wrong';
 const answer=reviewAnswer(question,result.correctAnswer),own=kind==='wrong'?reviewAnswer(question,submitted):null;
 const answerBlock=(label,value,cls)=>{const node=element('div',{class:cls},[text('span',label),text('strong',value.text)]);if(value.imageUrl)node.append(element('img',{src:value.imageUrl,alt:'Gambar '+label.toLowerCase(),referrerpolicy:'no-referrer'}));return node;};
 if(own||answer){const compare=element('div',{class:'review-answer-pair'+(own&&answer?' paired':'')});if(own)compare.append(answerBlock('Jawaban kamu',own,'review-answer-own'));if(answer)compare.append(answerBlock('Jawaban yang benar',answer,'review-answer-key'));content.append(compare);}
 const explanation=typeof result.explanation==='string'?result.explanation.trim():'';
 content.append(element('section',{class:'review-explanation'},[element('h3',{},[controlIcon('info'),text('span','Pembahasan')]),text('p',explanation||'Pembahasan belum tersedia untuk soal ini.',explanation?'':'review-explanation-missing')]));
 content.append(element('div',{class:'review-reflection'},[controlIcon(kind==='correct'?'check':'review'),text('span',kind==='correct'?'Jawaban kali ini tepat. Pahami alasannya.':kind==='skipped'?'Soal ini masih perlu dipelajari kembali.':'Cermati perbedaan jawaban sebelum lanjut.')]));
 return content;
}

function learningFeedback(nodes,question,result,submitted){
 const kind=result.skipped?'skipped':result.correct?'correct':'wrong';
 const title=nodes.isReview?reviewOutcome(result):kind==='correct'?'Jawaban tepat!':kind==='wrong'?'Belum tepat':'Soal dilewati';
 const icon=kind==='correct'?'check':kind==='wrong'?'info':'skip';
 const heading=element('div',{class:'learn-feedback-heading'},[element('span',{class:'learn-feedback-icon'},[controlIcon(icon)]),text('strong',title,'learn-feedback-title')]);
 const content=element('div',{class:'learn-feedback-content'});
 if(nodes.isReview)content.append(reviewFeedbackContent(question,result,submitted));
 else if(!result.correct&&result.correctAnswer!=null&&String(result.correctAnswer).trim()){
  const key=String(result.correctAnswer);
  const choice=question.choices?.find(c=>String(c.id)===key);
  const answer=choice?.text?key+'. '+choice.text:key;
  const correct=element('div',{class:'learn-correct-answer'},[text('span','Jawaban yang benar'),text('strong',answer)]);
  if(nodes.input&&kind==='wrong'){content.append(element('div',{class:'learn-answer-comparison'},[element('div',{class:'learn-own-answer'},[text('span','Jawaban kamu'),text('strong',nodes.input.value)]),correct]));}else content.append(correct);
 }
 if(!nodes.isReview&&result.explanation)content.append(element('div',{class:'learn-explanation'},[text('span','Pembahasan'),text('p',String(result.explanation))]));
 nodes.feedback.className='learn-feedback '+kind;
 nodes.feedback.replaceChildren(heading,content);
 if(!content.childElementCount)content.remove();
 nodes.rewards.replaceChildren();
 for(const [amount,label,iconName,cls] of [[result.xpEarned,'XP','star',''],[result.coinEarned,'coins','coin',' coin']]){
  if(Number(amount)>0)nodes.rewards.append(element('span',{class:'learn-reward'+cls},[controlIcon(iconName),text('strong','+'+formatNumber(amount)+' '+label)]));
 }
 if(nodes.rewards.childElementCount)heading.append(nodes.rewards);
 updateCompanion(nodes.companion,nodes.profile,kind,nodes.questionIndex);
 if(nodes.input)nodes.input.classList.add(kind);
}
function renderQuiz(){
 const state=activeQuiz;if(!state)return;
 const {profile,session}=state,question=session.question,subject=subjectTuple(profile,state.settings.subjectId);
 const total=Math.max(1,Number(session.progress.total)||1),current=Math.max(1,Number(session.progress.current)||1);
 const mode=state.settings.mode==='review'?'Review':Number(state.settings.limit)===5?'Quick Practice':'Practice';
 setTopbar(profile,'home');document.body.classList.remove('adventure-shell','adventure-transition-shell','adventure-home');document.body.classList.add('signature-learning');main.replaceChildren();
 const isReview=state.settings.mode==='review';
 const card=element('section',{class:'signature-learning-screen'+(isReview?' signature-review-session':''),'aria-label':(isReview?'Sesi Review ':'Sesi belajar ')+subject[1]});
 const exit=button('','sig-button sig-button-secondary learn-exit',requestQuizExit);setActionContent(exit,'Keluar sesi','logout');
 card.append(learningTopbar(profile,exit));
 const counter=text('strong',String(state.correct),'learn-correct-count');
 const hero=element('section',{class:'learn-session-header'},[element('div',{class:'learn-session-heading'},[element('div',{class:'learn-subject'},[subjectIllustration(subject[0]),element('div',{},[text('p',isReview?'Review · Belajar kembali':mode,'learn-mode'),text('h1',learningSubjectName(subject[1]))])]),element('div',{class:'learn-count'},[text('small','SOAL'),element('div',{},[text('strong',String(current)),text('span',' / '+total)])]),isReview?null:element('div',{class:'learn-score'},[controlIcon('check'),counter,text('span','benar')])]),progressNode(session,false,isReview)]);
 const panel=element('section',{class:'learn-question-panel','aria-labelledby':'learn-question-title'});
 const phase=isReview?element('div',{class:'review-phase','data-phase':'answer'},[controlIcon('book'),text('span','Pahami soal'),controlIcon('chevron'),text('strong','Pilih atau tulis jawaban'),controlIcon('chevron'),text('span','Pelajari pembahasan')]):null;
 if(phase)panel.append(phase);
 const type=question.type==='text'?'Isian singkat':question.type==='image-choice'?'Pilihan gambar':'Pilihan ganda';
 panel.append(element('div',{class:'learn-question-meta'},[text('span',type),text('span',question.difficulty||'') ]));
 learningPrompt(question,panel);
 if(question.imageUrl)panel.append(element('div',{class:'learn-question-image'},[element('img',{src:question.imageUrl,alt:'Gambar soal',referrerpolicy:'no-referrer'})]));
 const answerArea=element('div',{class:'learn-answer-area'});
 let check=null,input=null,selectedChoice=null,selectedButton=null;
 if(question.type==='text'){
  input=element('input',{id:'text-answer',class:'learn-text-answer',type:'text',autocomplete:'off',maxlength:'500',placeholder:'Tulis jawaban di sini','aria-label':'Jawaban kamu'});
  check=button('','sig-button sig-button-primary learn-check',()=>submitQuizAnswer(input.value.trim(),null,false));setActionContent(check,'Periksa jawaban','tick',{trailing:true});check.disabled=true;
  input.addEventListener('input',()=>{check.disabled=!input.value.trim();});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&input.value.trim()){e.preventDefault();submitQuizAnswer(input.value.trim(),null,false);}});
  answerArea.append(element('label',{htmlFor:'text-answer',class:'learn-input-label',text:'Jawaban kamu'}),element('div',{class:'learn-input-row'},[input]));
 }else{
  const compact=question.type!=='image-choice'&&question.choices.every(c=>!c.imageUrl&&(c.text||'').length<=24);
  const options=element('div',{class:'learn-options'+(question.type==='image-choice'?' learn-image-options':compact?' learn-compact-options':'')});
  if(isReview){check=button('','sig-button sig-button-primary learn-check',()=>{if(selectedChoice!==null)submitQuizAnswer(selectedChoice,selectedButton,false);});setActionContent(check,'Periksa jawaban','tick',{trailing:true});check.disabled=true;}
  question.choices.forEach(choice=>{
   const btn=button('','learn-option',()=>{if(!isReview){submitQuizAnswer(choice.id,btn,false);return;}if(state.locked)return;selectedChoice=choice.id;selectedButton=btn;for(const option of options.querySelectorAll('.learn-option')){option.classList.toggle('review-selected',option===btn);option.setAttribute('aria-pressed',String(option===btn));}check.disabled=false;});btn.dataset.choice=choice.id;if(isReview)btn.setAttribute('aria-pressed','false');
   btn.append(text('span',choice.id,'learn-option-letter'));
   if(choice.imageUrl)btn.append(element('img',{src:choice.imageUrl,alt:choice.text||'Pilihan '+choice.id,referrerpolicy:'no-referrer'}));
   if(choice.text)btn.append(text('span',choice.text,'learn-option-text'));
   btn.append(element('span',{class:'learn-option-mark','aria-hidden':'true'}));options.append(btn);
  });answerArea.append(options);
 }
 const feedback=element('div',{class:'learn-feedback',role:'status','aria-live':'polite',...(isReview?{tabindex:'-1'}:{})}),rewards=element('div',{class:'learn-answer-rewards'});
 const next=button('','sig-button sig-button-primary learn-next',goToNextQuestion);setActionContent(next,'Soal berikutnya','chevron',{trailing:true});next.disabled=true;next.hidden=true;
 const skip=button('','sig-button sig-button-secondary learn-skip',()=>submitQuizAnswer('',null,true));setActionContent(skip,'Lewati soal','skip');
 const response=element('div',{class:'learn-response'},[feedback]);
 feedback.classList.add('ready');feedback.append(controlIcon('info'),text('span',isReview?reviewInstruction(question.type):question.type==='text'?'Tulis jawaban, lalu periksa.':'Pilih satu jawaban. Pilihanmu langsung diperiksa.'));
 const actionStatus=text('span','','learn-action-status');
 panel.append(answerArea,response);
 const companion=createCompanion(profile,current===total?'final':'ready',current);
 const dock=element('section',{class:'learn-action-dock','aria-label':'Navigasi sesi'},[companion,element('div',{class:'learn-bottom-actions'},[skip,actionStatus,check,next])]);
 card.append(element('div',{class:'learn-workspace learn-active-workspace'},[hero,panel,dock]));
 state.nodes={card,answerArea,feedback,rewards,next,skip,counter,exit,check,input,actionStatus,companion,profile,isReview,phase,hasSelection:()=>selectedChoice!==null,questionIndex:current};
 main.append(card);window.scrollTo(0,0);panel.querySelector('h2').focus({preventScroll:true});
}

async function submitQuizAnswer(answer,selectedButton,skip){
 const state=activeQuiz;if(!state||state.locked)return;
 if(!skip&&!String(answer||'').trim()){state.nodes.feedback.textContent='Isi atau pilih jawaban terlebih dahulu.';state.nodes.feedback.className='learn-feedback validation';return;}
 const attempt=state.pendingAnswer=answerAttempt(state.pendingAnswer,state.session.question.id,answer,skip);answer=attempt.answer;skip=attempt.skip;
 state.locked=true;state.nodes.skip.disabled=true;state.nodes.exit.disabled=true;if(state.nodes.check)state.nodes.check.disabled=true;
 for(const btn of state.nodes.answerArea.querySelectorAll('button,input'))btn.disabled=true;
 state.nodes.feedback.replaceChildren(controlIcon('clock'),text('span','Memeriksa jawaban…'));state.nodes.feedback.className='learn-feedback pending';updateCompanion(state.nodes.companion,state.profile,'pending',state.nodes.questionIndex);
 if(selectedButton)selectedButton.classList.add('checking');
 try{
  const result=await api.submitAnswer(state.session.sessionId,attempt);
  if(activeQuiz!==state||!state.nodes.card.isConnected)return;
  state.pendingAnswer=null;state.lastResult=result;state.answerHistory[state.nodes.questionIndex-1]=result.skipped?'skipped':result.correct?'correct':'wrong';state.nodes.exit.disabled=false;
  if(result.correct)state.correct+=1;if(result.skipped)state.skipped+=1;state.nodes.counter.textContent=String(state.correct);
  const optionButtons=[...state.nodes.answerArea.querySelectorAll('.learn-option')];
  for(const btn of optionButtons){if(state.nodes.isReview){btn.classList.remove('review-selected');btn.removeAttribute('aria-pressed');}if(btn.dataset.choice===result.correctAnswer){btn.setAttribute('aria-label',btn.textContent.trim()+', jawaban benar');btn.classList.add('correct');btn.querySelector('.learn-option-mark').append(controlIcon('check'));}}
  if(selectedButton&&!result.correct){selectedButton.setAttribute('aria-label',selectedButton.textContent.trim()+', jawaban kamu belum tepat');selectedButton.classList.add('wrong');selectedButton.querySelector('.learn-option-mark').append(controlIcon('close'));}
  selectedButton?.classList.remove('checking');
  learningFeedback(state.nodes,state.session.question,result,answer);
  const progress=state.nodes.card.querySelector('.learn-progress');if(progress)progress.replaceWith(progressNode(state.session,true,state.nodes.isReview));
  if(state.nodes.phase){state.nodes.phase.dataset.phase='reflect';state.nodes.phase.replaceChildren(controlIcon('book'),text('span','Pahami soal'),controlIcon('chevron'),text('span','Jawaban diperiksa'),controlIcon('chevron'),text('strong','Pelajari pembahasan'));}
  state.nodes.skip.hidden=true;if(state.nodes.check)state.nodes.check.hidden=true;state.nodes.next.hidden=false;state.nodes.next.disabled=false;
  state.nodes.actionStatus.replaceChildren(controlIcon(result.skipped?'skip':'check'),text('span',result.sessionComplete?'Semua soal selesai':result.skipped?'Soal dilewati':'Jawaban diperiksa'));
  state.nodes.actionStatus.dataset.state=result.skipped?'skipped':'checked';
  setActionContent(state.nodes.next,result.sessionComplete?'Lihat hasil':'Soal berikutnya',result.sessionComplete?'report':'chevron',{trailing:true,well:true});
  if(state.nodes.isReview){state.nodes.feedback.focus({preventScroll:true});state.nodes.feedback.scrollIntoView({block:'nearest',inline:'nearest'});}else{state.nodes.next.focus({preventScroll:true});state.nodes.next.scrollIntoView({block:'nearest',inline:'nearest'});}
 }catch(error){
  if(activeQuiz!==state||!state.nodes.card.isConnected)return;
  selectedButton?.classList.remove('checking');state.locked=false;state.nodes.exit.disabled=false;const retry=button('','sig-button sig-button-primary',()=>submitQuizAnswer(attempt.answer,selectedButton,attempt.skip));setActionContent(retry,'Konfirmasi ulang jawaban','review');state.nodes.feedback.replaceChildren(controlIcon('info'),text('span','Jawaban belum dapat dikonfirmasi. '+errorMessage(error)+' Konfirmasi ulang jawaban yang sama.'),retry);state.nodes.feedback.className='learn-feedback validation';updateCompanion(state.nodes.companion,state.profile,'error',state.nodes.questionIndex);retry.focus({preventScroll:true});
 }
}

function goToNextQuestion(){
 const state=activeQuiz;if(!state?.lastResult)return;
 const result=state.lastResult;
 if(result.sessionComplete||!result.nextQuestion){showResult(state,result.summary);return;}
 state.session={...state.session,question:result.nextQuestion,progress:result.progress};state.locked=false;state.lastResult=null;renderQuiz();
}

function resultTone(score){
 if(score===100)return {kind:'perfect',title:'Perfect Session!',message:'Seluruh jawabanmu tepat. Pertahankan pemahamanmu!'};
 if(score>=80)return {kind:'great',title:'Kerja bagus!',message:'Kamu sudah memahami sebagian besar soal.'};
 if(score>=60)return {kind:'progress',title:'Selangkah lebih maju!',message:'Pelajari kembali bagian yang belum kamu kuasai.'};
 return {kind:'support',title:'Teruslah berusaha!',message:'Setiap latihan adalah kesempatan untuk belajar.'};
}
function resultRing(score){
 const ring=element('div',{class:'learn-result-ring','aria-label':'Nilai '+score+' dari 100',role:'img'});
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 128 128');svg.setAttribute('aria-hidden','true');
 for(const cls of ['track','fill']){
  const c=document.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,v] of Object.entries({cx:64,cy:64,r:53,pathLength:100,class:'learn-ring-'+cls}))c.setAttribute(k,v);
  if(cls==='fill'){c.setAttribute('stroke-dasharray',Math.max(0,Math.min(100,score))+' 100');c.setAttribute('transform','rotate(-90 64 64)');}
  svg.append(c);
 }
 ring.append(svg,element('div',{class:'learn-ring-copy','aria-hidden':'true'},[text('strong',String(score)),text('small','dari 100')]));
 if(score===100)for(let i=0;i<3;i++)ring.append(element('span',{class:'learn-result-spark spark-'+i,'aria-hidden':'true'}));
 return ring;
}

function showReviewResult(state,summary){
 const profile=state.profile,subject=subjectTuple(profile,state.settings.subjectId),m=reviewRecovery(summary);
 const display=v=>v===null?'—':String(v);
 const heading=m.complete?'Semua soal sesi ini berhasil diperbaiki!':m.correct>0?'Selangkah lebih maju!':'Terima kasih sudah mencoba kembali!';
 const message=m.complete?'Pertahankan pemahamanmu dan lanjutkan belajar.':m.remaining===null?'Rincian hasil belum tersedia.':m.remaining>0?'Soal yang belum tepat atau dilewati masih bisa kamu pelajari kembali.':'Terus belajar dengan teliti.';
 const hero=element('section',{class:'review-result-hero'},[
  element('div',{class:'review-result-copy'},[element('div',{class:'learn-result-kicker'},[controlIcon('check'),text('span','REVIEW SELESAI')]),element('div',{class:'learn-result-course'},[subjectIllustration(subject[0]),element('div',{},[text('h1',learningSubjectName(subject[1])),text('p','Grade '+profile.grade+' · '+display(m.total)+' soal')])]),element('h2',{tabindex:'-1',text:heading}),text('p',message,'review-result-message')]),
  element('div',{class:'review-recovered-count'},[text('strong',display(m.correct)),text('span','dari '+display(m.total)+' soal diperbaiki')])
 ]);
 const stats=element('div',{class:'review-result-stats'},[['check',m.correct,'Diperbaiki','correct'],['info',m.wrong,'Belum tepat','wrong'],['skip',m.skipped,'Dilewati','skipped']].map(([icon,value,label,kind])=>element('div',{'data-outcome':kind},[controlIcon(icon),text('strong',display(value)),text('small',label)])));
 const history=state.answerHistory||[],strip=element('div',{class:'learn-result-strip review-result-strip',role:'list','aria-label':'Hasil jawaban menurut urutan soal',style:'--result-count:'+Math.max(1,Math.min(m.total??1,10))});
 const labels={correct:'Berhasil diperbaiki',wrong:'Belum tepat',skipped:'Dilewati'};
 for(let i=0;i<Math.min(m.total??0,5);i++){const kind=history[i],label=labels[kind]||'Status tidak tersedia';strip.append(element('div',{class:'learn-result-segment '+(labels[kind]?kind:'unknown'),role:'listitem','aria-label':'Soal '+(i+1)+': '+label,title:'Soal '+(i+1)+': '+label},[text('span',String(i+1)),controlIcon(kind==='correct'?'tick':kind==='wrong'?'close':kind==='skipped'?'skip':'info')]));}
 const queueValue=text('strong','Memuat…','review-queue-value'),queueNote=text('p','Memeriksa antrean pelajaran setelah sesi ini.','review-queue-note');
 const queue=element('section',{class:'review-recovery-summary','aria-live':'polite'},[element('div',{class:'review-queue-heading'},[controlIcon('review'),text('h3','Sisa Review pelajaran ini'),queueValue]),queueNote]);
 const rewards=element('section',{class:'learn-result-reward-section','aria-label':'Reward sesi'},[element('h3',{},[controlIcon('gift'),text('span','Reward sesi')]),element('div',{class:'learn-result-reward-grid'},[['star',summary.xpEarned,'XP','Experience points'],['coin',summary.coinsEarned,'','Coins']].map(([icon,value,unit,label])=>element('div',{class:'learn-result-reward'},[controlIcon(icon),element('div',{},[text('strong',value==null?'—':'+'+formatNumber(value)+(unit?' '+unit:'')),text('small',label)])])))]);
 if(Number(summary.perfectBonusCoins)>0)rewards.append(text('p','Termasuk bonus Perfect +'+formatNumber(summary.perfectBonusCoins)+' coins.','learn-perfect-note'));
 const actions=element('div',{class:'result-actions'}),status=text('p','','start-status');
 const home=button('','sig-button sig-button-primary',()=>renderHome(profile));setActionContent(home,'Kembali Home','home',{trailing:true,well:true});
 let checkingQueue=false;const again=button('','sig-button sig-button-secondary',async()=>{if(checkingQueue)return;checkingQueue=true;again.disabled=true;home.disabled=true;status.textContent='Memeriksa antrean…';try{const n=await refreshQueue();if(!card.isConnected||location.hash!==route)return;if(n===null||n===0){status.textContent=n===0?'Antrean sudah kosong.':'Antrean belum dapat dikonfirmasi.';return;}const ok=await startQuizFromHome(profile,state.dashboard,state.settings,again,status);if(!ok&&card.isConnected&&location.hash===route)await refreshQueue();}finally{checkingQueue=false;if(card.isConnected){again.disabled=false;home.disabled=false;}}});setActionContent(again,'Lanjut Review','review');again.hidden=true;const retry=button('','sig-button sig-button-secondary review-queue-retry',()=>refreshQueue());setActionContent(retry,'Muat ulang antrean','review');retry.hidden=true;queue.append(retry);actions.append(again,home);
 const companion=createCompanion(profile,m.complete?'perfect':m.correct>0?'result-great':'result-support',1,'learn-result-companion');
 const score=element('div',{class:'review-secondary-score'},[text('span','Nilai sesi (tercatat seperti biasa)'),text('strong',m.score===null?'—':String(m.score)+' / 100')]);
 const card=element('section',{class:'result-panel signature-result-card learn-celebration-card review-result-card'},[hero,stats,element('section',{class:'learn-result-history'},[text('h3','Hasil tiap soal'),strip]),queue,score,rewards,companion,actions,status]);
 const screen=element('section',{class:'signature-learning-screen signature-review-result'},[learningTopbar(profile,null),element('div',{class:'learn-workspace learn-result-workspace learn-celebration-workspace'},[card])]);main.replaceChildren(screen);window.scrollTo(0,0);hero.querySelector('h2').focus({preventScroll:true});
 const baseline=state.achievementBaseline;state.achievementBaseline=null;
 celebrateSessionAchievements(profile.id,baseline,card);
 const route=location.hash;
 let queueRequest=0;async function refreshQueue(){const token=++queueRequest;again.hidden=true;retry.hidden=true;queueValue.textContent='Memuat…';queueNote.textContent='Memeriksa antrean terbaru.';let n=null;try{const fresh=await api.dashboard(profile.id,{fresh:true});if(!card.isConnected||location.hash!==route||token!==queueRequest)return null;n=reviewQueueCount(fresh,profile.id,state.settings.subjectId);if(n!==null)state.dashboard=fresh;}catch{/* show unknown, never zero */}if(!card.isConnected||location.hash!==route||token!==queueRequest)return null;const kind=reviewQueueStatus(n);queue.dataset.state=kind;queueValue.textContent=n===null?'—':formatNumber(n)+' soal';queueNote.textContent=kind==='unknown'?'Antrean belum bisa dikonfirmasi. Coba muat ulang.':kind==='empty'?'Antrean pelajaran ini sudah kosong.':'Termasuk soal di luar sesi ini.';again.hidden=kind!=='ready';retry.hidden=kind!=='unknown';return n;}refreshQueue();
}

function showResult(state,summary){
 activeQuiz=null;
 if(!summary){renderHome(state.profile);return;}
 if(state.settings.mode==='review'){showReviewResult(state,summary);return;}
 const score=Number(summary.score),tone=resultTone(score),profile=state.profile,subject=subjectTuple(profile,state.settings.subjectId);
 const mode=state.settings.mode==='review'?'Review':Number(state.settings.limit)===5?'Quick Practice':'Practice';
 const total=Number(summary.total)||Number(state.session.progress.total)||0;
 const hero=element('section',{class:'learn-result-hero'},[
  element('div',{class:'learn-result-hero-copy'},[
   element('div',{class:'learn-result-kicker'},[controlIcon(score===100?'award':'check'),text('span',mode.toUpperCase()+' SELESAI')]),
   element('div',{class:'learn-result-course'},[subjectIllustration(subject[0]),element('div',{},[text('h1',learningSubjectName(subject[1])),text('p','Grade '+profile.grade+' · '+total+' soal')])]),
   element('h2',{tabindex:'-1',text:tone.title}),text('p',tone.message,'result-message')
  ]),resultRing(score)
 ]);
 const stats=element('div',{class:'result-stats'},[['check',summary.correct,'Benar'],['close',summary.wrong,'Belum tepat'],['skip',summary.skipped,'Dilewati']].map(([icon,value,label])=>element('div',{},[controlIcon(icon),text('strong',String(value)),text('small',label)])));
 const history=state.answerHistory||[];
 const strip=element('div',{class:'learn-result-strip',role:'list','aria-label':'Hasil jawaban menurut urutan soal',style:'--result-count:'+Math.max(1,Math.min(total,10))});
 const outcomeLabels={correct:'Benar',wrong:'Belum tepat',skipped:'Dilewati'};
 for(let i=0;i<total;i++){
  const outcome=history[i],label=outcomeLabels[outcome]||'Status tidak tersedia';
  strip.append(element('div',{class:'learn-result-segment '+(outcome||'unknown'),role:'listitem','aria-label':'Soal '+(i+1)+': '+label,title:'Soal '+(i+1)+': '+label},[text('span',String(i+1)),controlIcon(outcome==='correct'?'tick':outcome==='wrong'?'close':outcome==='skipped'?'skip':'info')]));
 }
 const rewards=element('section',{class:'learn-result-reward-section','aria-label':'Reward sesi'},[
  element('h3',{},[controlIcon('gift'),text('span','Reward sesi')]),
  element('div',{class:'learn-result-reward-grid'},[['star',summary.xpEarned,'XP','Experience points'],['coin',summary.coinsEarned,'','Coins']].map(([icon,value,unit,label])=>element('div',{class:'learn-result-reward'},[controlIcon(icon),element('div',{},[text('strong','+'+formatNumber(value)+(unit?' '+unit:'')),text('small',label)])])))
 ]);
 if(Number(summary.perfectBonusCoins)>0)rewards.append(text('p','Termasuk bonus Perfect +'+formatNumber(summary.perfectBonusCoins)+' coins.','learn-perfect-note'));
 const actions=element('div',{class:'result-actions'}),status=text('p','','start-status');
 const perfect=score===100&&Number(summary.wrong)===0&&Number(summary.skipped)===0;
 const again=button('','sig-button '+(perfect?'sig-button-secondary':'sig-button-primary'),async()=>{home.disabled=true;await startQuizFromHome(profile,state.dashboard,state.settings,again,status);if(home.isConnected)home.disabled=false;});setActionContent(again,'Ulangi sesi','review',{trailing:!perfect,well:!perfect});
 const home=button('','sig-button '+(perfect?'sig-button-primary':'sig-button-secondary'),()=>renderHome(profile));setActionContent(home,'Kembali Home','home',{trailing:perfect,well:perfect});
 actions.append(...(perfect?[again,home]:[home,again]));
 const companion=createCompanion(profile,tone.kind==='perfect'?'perfect':tone.kind==='great'?'result-great':'result-support',1,'learn-result-companion');
 const card=element('section',{class:'result-panel signature-result-card learn-celebration-card','data-tier':tone.kind},[hero,stats,element('section',{class:'learn-result-history'},[text('h3','Hasil jawaban'),strip]),rewards,companion,actions,status]);
 const screen=element('section',{class:'signature-learning-screen'},[learningTopbar(profile,null),element('div',{class:'learn-workspace learn-result-workspace learn-celebration-workspace'},[card])]);main.replaceChildren(screen);window.scrollTo(0,0);hero.querySelector('h2').focus({preventScroll:true});
 const baseline=state.achievementBaseline;state.achievementBaseline=null;
 celebrateSessionAchievements(profile.id,baseline,card);
 api.dashboard(profile.id).then((fresh)=>{state.dashboard=fresh;}).catch(()=>{});
}

function reportContent(profile,dashboard){return renderSignatureReport(profile,dashboard);}

function robotContent(profile,dashboard){return renderRobotLab(profile,dashboard);}

async function loadDashboardPage(profile,page,force=false){
 const token=++viewToken,route=location.hash;setTopbar(profile,page);preference(profile.id);
 const stillHere=()=>token===viewToken&&location.hash===route&&!document.querySelector('#logout-family')?.disabled;
 const loading=showSignatureLoading(main,{profile,page});
 try{
  const dashboard=await awaitRead(()=>api.dashboard(profile.id,force?{fresh:true}:{}));
  if(!stillHere())return;
  if(dashboard?.profileId&&dashboard.profileId!==profile.id)throw new Error('Profile mismatch');
  const content=page==='report'?reportContent(profile,dashboard):page==='robot'?robotContent(profile,dashboard):homeContent(profile,dashboard);
  const view=page==='report'||page==='robot'?content:learningLayout(profile,dashboard,content);
  const wasVisible=loading.visible();clearSignatureLoading(main);main.replaceChildren(view);if(wasVisible)arriveSignature(view);
 }catch(error){
  if(!stillHere())return;
  const auth=error instanceof ApiError&&(error.status===401||error.status===403);
  showSignatureError(main,{profile,page,auth,onRetry:()=>{if(stillHere()){if(auth)location.reload();else loadDashboardPage(profile,page,true);}}});
 }finally{loading.dispose();}
}
function renderHome(profile){const hash=`#/${profile.id}/home`;if(location.hash===hash)render();else location.hash=hash;}

function render(){
 clearSignatureLoading(main);
 main.querySelector('.arcade-hub')?.dispose?.();
 document.body.classList.remove('signature-learning','signature-assessment');activeQuiz=null;const state=routeState();
 if(state.page==='profiles'){++viewToken;showProfiles();return;}
 if(state.page==='arcade'){++viewToken;setTopbar(state.profile,'arcade');preference(state.profile.id);const hub=renderArcadeHub(state.profile);main.replaceChildren(hub);hub.refreshStatus();document.title=state.profile.name+' · UbayBian Arcade';window.scrollTo(0,0);return;}
 loadDashboardPage(state.profile,state.page);
 document.title=`${state.profile.name} · UbayBian`;
 window.scrollTo({top:0,behavior:'instant'});
}

document.addEventListener('ubaybian:arcade-refresh',event=>{const hub=main.querySelector('.arcade-hub');if(hub?.dataset.profile!==event.detail?.profileId)return;api?.invalidateDashboard(event.detail.profileId);hub.refreshStatus();});
document.addEventListener('ubaybian:arcade-closed',event=>{const hub=main.querySelector('.arcade-hub');if(hub?.dataset.profile===event.detail?.profileId)hub.refreshSound();});
if(switchButton)switchButton.addEventListener('click',()=>{preference(null);location.hash='';});
if(navHome)navHome.addEventListener('click',()=>navTo('home'));
if(navReport)navReport.addEventListener('click',()=>navTo('report'));
if(navRobot)navRobot.addEventListener('click',()=>navTo('robot'));
const brand=document.querySelector('.brand');if(brand)brand.addEventListener('click',(event)=>{event.preventDefault();const state=routeState();if(state.profile)navTo('home');else location.hash='';});
window.addEventListener('hashchange',()=>{if(guardExamNavigation())return;if(activeQuiz&&document.body.classList.contains('signature-learning')){history.replaceState(null,'',`#/${activeQuiz.profile.id}/home`);requestQuizExit();return;}render();});
window.addEventListener('beforeunload',event=>{if(examInProgress()||(activeQuiz&&document.body.classList.contains('signature-learning')&&!activeQuiz.lastResult?.sessionComplete)){event.preventDefault();event.returnValue='';}});
// An empty route always shows the chooser. Never auto-enter a previous child's profile.
render();
