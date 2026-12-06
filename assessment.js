import {pictureChoiceText,isPictureQuestion,reliableQuestionImage} from './question-images.js?v=0.20.3-imagefix1';
import {readingPresentation,createReadingPanel,readingSetRange} from './stimulus-reading.js?v=0.20.3';
import {apiBase,backendEnabled} from './config.js';
import {createApiClient,ApiError} from './api.js?v=0.20.3';
import {createCompanion} from './learning-companion.js?v=0.11.7';
import {findProfile,findSubject} from './profiles.js';
import {setActionContent,controlIcon} from './signature-ui.js?v=0.11.5.1';
import {subjectIllustration} from './signature-icons.js?v=0.11.4';
import {captureAchievementBaseline,celebrateSessionAchievements} from './badge-showcase.js?v=0.20.3';

const main=document.querySelector('#main'),api=backendEnabled?createApiClient(apiBase):null;
let activeExam=null,examTimer=null,busy=false,finishing=false,achievementBaseline=null,autoAttempted=false;
let answered=new Set(),flagged=new Set();
function el(tag,attrs={},children=[]){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v==null)continue;if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k==='disabled'||k==='hidden')n[k]=Boolean(v);else n.setAttribute(k,v);}for(const child of children)if(child)n.append(child);return n;}
const text=(tag,value,cls)=>el(tag,{text:value,class:cls});
function button(label,cls,handler,icon,opts){const n=el('button',{type:'button',class:cls,text:label});if(icon)setActionContent(n,label,icon,opts);n.addEventListener('click',handler);return n;}
const primary='sig-button sig-button-primary',secondary='sig-button sig-button-secondary';
const currentProfile=()=>findProfile(document.body.dataset.profile||'');
const errorMessage=e=>e instanceof ApiError?e.message:'Koneksi bermasalah. Silakan coba kembali.';
export function examAvailable(profile,subjectId){return Boolean(findSubject(profile,subjectId));}
const writing=q=>q.type==='open-response',isText=q=>q.type==='text'||writing(q);
const subjectName=()=>{const name=findSubject(currentProfile(),activeExam?.subjectId)?.[1]||'Assessment';return /^(PAI|PAIBP)$/.test(name)?name:name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());};
const clock=s=>String(Math.floor(Math.max(0,s)/60)).padStart(2,'0')+':'+String(Math.max(0,s)%60).padStart(2,'0');
const remaining=()=>Math.max(0,Math.ceil((Number(activeExam?.deadlineAt||0)-Date.now())/1000));
function focusShell(){document.body.classList.remove('adventure-shell','adventure-transition-shell','adventure-home');document.body.classList.add('signature-learning','signature-assessment');}
function topbar(action){const p=currentProfile();return el('header',{class:'learn-topbar'},[el('div',{class:'learn-brand'},[el('img',{src:'assets/ubaybian-signature-mark.svg',alt:'',width:42,height:42}),el('div',{},[el('span',{class:'learn-wordmark'},[text('span','ubay'),text('b','bian')]),text('small','LEARN · PLAY · GROW')])]),el('div',{class:'learn-profile'},[el('img',{src:p?.id==='bian'?'assets/bian-cosmic-scout.svg':'assets/ubay-cosmic-spider-bot.svg',alt:'',width:34,height:34}),el('div',{},[text('strong',p?.name||''),text('small','Grade '+(p?.grade||''))])]),action]);}
function saveStateNode(message,error=false){const icon=error?'info':message==='Jawaban tersimpan'?'check':message.startsWith('Menyimpan')||message.includes('Mengirim')?'clock':'info';return [controlIcon(icon),text('span',message)];}
function setStatus(message,error=false){const s=document.querySelector('#exam-save-state');if(s){s.replaceChildren(...saveStateNode(message,error));s.dataset.error=String(error);s.dataset.saved=String(message==='Jawaban tersimpan');}}
function answerValue(){if(!activeExam)return '';return isText(activeExam.question)?document.querySelector('#exam-text-answer')?.value.trim()||'':document.querySelector('.sa-option.selected')?.dataset.choice||'';}
function updateStatus(){if(!activeExam)return;const {current,total}=activeExam.progress;const count=activeExam.answeredCount;const group=readingSetRange(readingPresentation(activeExam.question).context,current,total);const n=document.querySelector('#exam-answered');if(n)n.textContent=count+' / '+total;const bar=document.querySelector('.sa-progress');if(bar){bar.setAttribute('aria-valuenow',String(count));bar.firstElementChild.style.width=(count/total*100)+'%';}
 document.querySelectorAll('.sa-number').forEach(b=>{const pos=Number(b.dataset.position);b.classList.toggle('answered',answered.has(pos));b.classList.toggle('flagged',flagged.has(pos));b.classList.toggle('current',pos===current);if(pos===current)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');const inSet=Boolean(group&&pos>=group.start&&pos<=group.end);b.classList.toggle('sig-in-reading-set',inSet);b.setAttribute('aria-label','Soal '+pos+(answered.has(pos)?', terjawab':', belum terjawab')+(flagged.has(pos)?', ditandai':'')+(inSet?', dalam set stimulus saat ini':''));});
 const countLabel=document.querySelector('.sa-count-label');if(countLabel)countLabel.textContent=(total-count)+' belum dijawab · '+flagged.size+' ditandai';
 const mark=document.querySelector('.sa-flag');if(mark){mark.setAttribute('aria-pressed',String(flagged.has(current)));setActionContent(mark,flagged.has(current)?'Hapus tanda':'Tandai soal','flag');}
}
let lockedFocus=null;
function lock(value){if(value)lockedFocus=document.activeElement;busy=value;document.querySelectorAll('.sa-exam button,.sa-exam textarea').forEach(n=>{if(value){n.dataset.wasDisabled=String(n.disabled);n.disabled=true;}else if('wasDisabled' in n.dataset){n.disabled=n.dataset.wasDisabled==='true';delete n.dataset.wasDisabled;}});if(!value){if(lockedFocus?.isConnected&&!lockedFocus.disabled&&document.activeElement===document.body)lockedFocus.focus({preventScroll:true});lockedFocus=null;}}
async function persistCurrent(){if(!activeExam)return;let value=answerValue();const q=activeExam.question,old=activeExam.savedAnswer||'';if(!value&&old){const input=document.querySelector('#exam-text-answer');if(input)input.value=old;setStatus('Jawaban sebelumnya dipertahankan. Untuk mengubahnya, isi jawaban baru.');return;}if(!value||value===old)return;
 setStatus('Menyimpan jawaban…');const saved=await api.saveExamAnswer(activeExam.sessionId,{questionId:q.id,answer:value});if(!saved.saved)throw Error('Save not confirmed');activeExam={...activeExam,savedAnswer:value,answeredCount:saved.answeredCount,remainingSeconds:saved.remainingSeconds,expired:saved.expired};answered.add(activeExam.progress.current);updateStatus();setStatus('Jawaban tersimpan');}
async function operate(fn){if(busy||finishing||!activeExam)return;lock(true);try{await fn();}catch(e){setStatus(errorMessage(e),true);}finally{if(activeExam&&!finishing){lock(false);if(remaining()===0&&!autoAttempted)submitExam(true);}}}
async function go(position){if(position<1||position>activeExam.progress.total)return;await operate(async()=>{await persistCurrent();const next=await api.examQuestion(activeExam.sessionId,position-1);activeExam={...activeExam,...next,blueprint:activeExam.blueprint};if(next.savedAnswer)answered.add(position);renderExam();});}
function option(choice){const n=button('','sa-option',()=>operate(async()=>{document.querySelectorAll('.sa-option').forEach(b=>{b.classList.toggle('selected',b===n);b.setAttribute('aria-pressed',String(b===n));});await persistCurrent();}));n.dataset.choice=choice.id;const selected=activeExam.savedAnswer===choice.id;n.classList.toggle('selected',selected);n.setAttribute('aria-pressed',String(selected));n.append(text('span',choice.id,'sa-letter'));const choiceLabel=pictureChoiceText(choice);if(choiceLabel)n.append(text('span',choiceLabel,'sa-option-copy'));if(choice.imageUrl)n.append(reliableQuestionImage(el('img',{alt:choiceLabel||'Pilihan '+choice.id,referrerpolicy:'no-referrer'}),choice.imageUrl));return n;}
function promptNode(view){return el('h2',{class:'sa-question-text',id:'sa-question-title',tabindex:'-1',text:view.question});}
function renderExam(){if(!activeExam)return;focusShell();const q=activeExam.question,{current,total}=activeExam.progress,view=readingPresentation(q);
 const exit=button('Keluar sesi',secondary,requestExit,'logout');
 const hero=el('section',{class:'sa-hero'},[el('div',{class:'sa-hero-main'},[el('div',{class:'learn-subject'},[subjectIllustration(activeExam.subjectId),el('div',{},[text('p','ASSESSMENT','learn-mode'),text('h1',subjectName())])]),el('div',{class:'sa-metric'},[text('small','Terjawab'),el('strong',{id:'exam-answered',text:activeExam.answeredCount+' / '+total})]),el('div',{class:'sa-timer'},[controlIcon('clock'),el('div',{},[text('small','Sisa waktu'),el('strong',{id:'exam-timer',text:clock(remaining())})])])]),el('div',{class:'sa-progress','role':'progressbar','aria-label':'Soal terjawab','aria-valuemin':0,'aria-valuemax':total,'aria-valuenow':activeExam.answeredCount},[el('span')])]);
 const kind=writing(q)?'Open response':q.type==='text'?'Isian singkat':isPictureQuestion(q)?'Pilihan gambar':'Pilihan ganda';
 const card=el('section',{class:'sa-question','aria-labelledby':'sa-question-title'},[el('div',{class:'sa-question-meta'},[text('strong','Soal '+String(current).padStart(2,'0')+' / '+total),text('span',kind)]),promptNode(view)]);
 if(view.imageUrl)card.append(reliableQuestionImage(el('img',{class:'sa-question-image',alt:'Gambar soal',referrerpolicy:'no-referrer'}),view.imageUrl));
 if(isText(q)){const input=el('textarea',{id:'exam-text-answer',rows:writing(q)?5:2,maxlength:writing(q)?1000:500,placeholder:'Tulis jawabanmu di sini','aria-label':'Jawaban kamu'});input.value=activeExam.savedAnswer||'';input.addEventListener('input',()=>setStatus('Perubahan belum disimpan'));card.append(el('label',{for:'exam-text-answer',class:'sa-label',text:'Jawaban kamu'}),input);if(writing(q))card.append(text('p','Jawaban ini akan diperiksa setelah Assessment. Nilai akhir menunggu review.','sa-hint'));}
 else{const options=el('div',{class:'sa-options'+(isPictureQuestion(q)?' image-options':q.choices.some(c=>c.text?.length>55)?' long-options':'')});q.choices.forEach(c=>options.append(option(c)));card.append(options);}
 if(view.context){const body=el('div',{class:'sig-reading-question'});while(card.firstChild)body.append(card.firstChild);card.classList.add('sig-reading-layout');card.append(createReadingPanel(view.context),body);}
 const mark=button('Tandai soal','sig-button sig-button-secondary sa-flag',()=>{if(flagged.has(current))flagged.delete(current);else flagged.add(current);updateStatus();},'flag');
 const prev=button('Sebelumnya',secondary,()=>go(current-1),'chevron-left');prev.disabled=current===1;
 const next=button('Berikutnya',primary,()=>go(current+1),'chevron',{trailing:true,well:true});next.disabled=current===total;
 const finish=button('Review & submit',primary,requestSubmit,'check',{trailing:true});
 const jump=button('Nomor soal',secondary,()=>{const title=document.querySelector('#sa-navigator-title');title?.focus();title?.scrollIntoView({block:'nearest'});},'sort');jump.classList.add('sa-jump');
 const nav=el('section',{class:'sa-navigation','aria-label':'Navigasi Assessment'},[el('span',{id:'exam-save-state',role:'status','data-saved':String(Boolean(activeExam.savedAnswer))},saveStateNode(activeExam.savedAnswer?'Jawaban tersimpan':'Jawaban belum diisi')),el('div',{class:'sa-nav-buttons'},[jump,mark,prev,current===total?finish:next])]);
 const grid=el('div',{class:'sa-number-grid',role:'group','aria-label':'Pilih nomor soal'});for(let pos=1;pos<=total;pos++){const n=button(String(pos),'sa-number',()=>go(pos));n.dataset.position=pos;n.append(controlIcon('check','sa-number-check'));grid.append(n);}
 const group=readingSetRange(view.context,current,total);
 const side=el('aside',{class:'sa-sidebar','aria-labelledby':'sa-navigator-title'},[el('h2',{id:'sa-navigator-title',tabindex:'-1',text:'Navigasi soal'}),text('p','','sa-count-label'),group?text('p','Set stimulus · soal '+group.start+'–'+group.end,'sig-reading-nav-note'):null,grid,el('div',{class:'sa-legend'},[['answered','Terjawab'],['unanswered','Belum dijawab'],['current','Soal saat ini'],['flagged','Ditandai']].map(([cls,label])=>el('span',{},[el('i',{class:cls}),text('span',label)]))),text('p','Jawaban dan pembahasan baru ditampilkan setelah submit.','sa-hint'),button('Review & submit','sig-button sig-button-primary sa-submit',requestSubmit,'check',{trailing:true})]);
 const screen=el('section',{class:'signature-learning-screen sa-exam'},[topbar(exit),el('div',{class:'sa-workspace'},[hero,el('div',{class:'sa-columns'},[el('div',{class:'sa-main'},[card,nav]),side])])]);main.replaceChildren(screen);updateStatus();tick();window.scrollTo(0,0);card.querySelector('#sa-question-title')?.focus({preventScroll:true});}
function modal(title,description,actions,stats=null){const opener=lockedFocus||document.activeElement;const existing=document.querySelector('.sa-dialog');if(existing)existing.remove();const d=el('dialog',{class:'sa-dialog','aria-label':title},[text('h2',title),stats?el('div',{class:'sa-dialog-stats'},stats.map(([label,value,cls])=>el('div',{class:cls},[text('strong',String(value)),text('span',label)]))):null,text('p',description),el('div',{class:'sa-dialog-actions'},actions)]);d.addEventListener('close',()=>{d.remove();if(opener?.isConnected&&!opener.disabled)opener.focus({preventScroll:true});});document.querySelector('.sa-exam')?.append(d);d.showModal();(title.startsWith('Keluar')?actions.at(-1):actions[0])?.focus();return d;}
function requestExit(){if(busy||finishing||!activeExam)return;let d;d=modal('Keluar dari Assessment?','Sesi tidak dapat dilanjutkan dari Home. Jawaban yang telah disimpan tetap tercatat, dan waktu sesi tidak dihentikan.',[button('Keluar sesi',secondary,()=>{d.close();leaveExam();},'logout'),button('Lanjut mengerjakan',primary,()=>d.close(),'chevron',{trailing:true})]);}
export function guardExamNavigation(){if(!activeExam||!document.querySelector('.sa-exam'))return false;history.replaceState(null,'','#/'+currentProfile()?.id+'/home');requestExit();return true;}
export function examInProgress(){return Boolean(activeExam&&!finishing&&document.querySelector('.sa-exam'));}
function leaveExam(){clearInterval(examTimer);activeExam=null;finishing=false;busy=false;achievementBaseline=null;document.body.classList.remove('signature-learning','signature-assessment','exam-mode-active');location.hash='#/'+(currentProfile()?.id||'bian')+'/home';window.dispatchEvent(new HashChangeEvent('hashchange'));}
async function requestSubmit(){if(activeExam&&remaining()===0){await submitExam(true);return;}await operate(async()=>{await persistCurrent();const total=activeExam.progress.total,count=activeExam.answeredCount;let d;d=modal('Periksa sebelum submit',(total-count>0?'Masih ada '+(total-count)+' soal yang belum dijawab. ':'Semua soal telah dijawab. ')+'Setelah submit, jawaban tidak dapat diubah.',[button('Kembali ke soal',secondary,()=>d.close(),'chevron-left'),button('Submit Assessment',primary,()=>{d.close();submitExam(false);},'check',{trailing:true})],[['Terjawab',count,'answered'],['Belum dijawab',total-count,'unanswered'],['Ditandai',flagged.size,'flagged']]);});}
function tick(){if(!activeExam||finishing)return;const s=remaining(),n=document.querySelector('#exam-timer');if(n){n.textContent=clock(s);n.closest('.sa-timer').classList.toggle('warning',s<=300);}if(!s&&!busy&&!autoAttempted)submitExam(true);}
async function submitExam(auto=false){if(!activeExam||finishing||busy)return;if(auto)autoAttempted=true;finishing=true;lock(true);document.querySelector('.sa-dialog')?.close();setStatus(auto?'Waktu habis. Mengirim Assessment…':'Mengirim Assessment…');try{try{await persistCurrent();}catch(e){if(!(e instanceof ApiError&&e.code==='EXAM_TIME_EXPIRED'))throw e;}const result=await api.finishExam(activeExam.sessionId);clearInterval(examTimer);renderExamResult(result);const baseline=achievementBaseline;achievementBaseline=null;celebrateSessionAchievements(currentProfile()?.id,baseline,main.querySelector('.sa-result'));}catch(e){finishing=false;lock(false);setStatus(errorMessage(e)+' Gunakan Review & submit untuk mencoba kembali.',true);}}
const reviewStates={correct:{label:'Benar',icon:'check'},wrong:{label:'Belum tepat',icon:'close'},empty:{label:'Belum dijawab',icon:'skip'},pending:{label:'Menunggu review',icon:'clock'}};
function reviewState(item){return !String(item.answer??'').trim()?'empty':item.manualReview||item.needsReview?'pending':item.correct?'correct':'wrong';}
function resultReward(reward,s){
 if(!reward)return null;
 const root=el('section',{class:'sa-reward-panel','aria-label':'Reward Assessment'});
 const head=el('div',{class:'sa-reward-head'},[controlIcon('gift'),text('h2','Reward Assessment')]);root.append(head);
 if(reward.eligible){
  head.append(text('span','Diperoleh','sa-reward-status earned'));
  root.append(el('div',{class:'sa-earned'},[el('div',{},[controlIcon('star'),text('strong','+'+reward.xpEarned+' XP')]),el('div',{},[controlIcon('coin'),text('strong','+'+reward.coinsEarned+' coins')])]));
  if(Number(reward.policyVersion)>=2){
   root.append(el('div',{class:'sa-reward-breakdown'},[['Effort',reward.effortXp,reward.effortCoins],['Completion',reward.completionXp,reward.completionCoins],['Auto Accuracy',reward.accuracyXp,reward.accuracyCoins]].map(([name,x,c])=>el('div',{},[text('small',name),text('strong','+'+x+' XP · +'+c+' coins')]))));
   root.append(text('p','Open response yang dijawab ikut Effort & Completion.','sa-hint'));
  }else root.append(text('p','Termasuk +'+reward.completionXp+' XP completion bonus.','sa-hint'));
  root.append(text('p','Reward hanya diberikan pada percobaan pertama yang memenuhi syarat.','sa-hint'));
 }else if(reward.status==='incomplete'){
  const threshold=Number(reward.completionThreshold)||0,done=Number(s.answered)||0;
  head.append(text('span','Belum memenuhi syarat','sa-reward-status'));
  const bar=el('div',{class:'sa-reward-track',role:'progressbar','aria-label':'Progres syarat reward','aria-valuemin':0,'aria-valuemax':threshold,'aria-valuenow':Math.min(done,threshold)},[el('span',{style:'width:'+Math.min(100,threshold?done/threshold*100:0)+'%'})]);
  root.append(el('div',{class:'sa-reward-progress-label'},[text('strong',done+' / '+threshold+' soal'),text('span','Syarat minimum')]),bar,text('p','Belum ada XP atau coins. Jawab minimal '+threshold+' dari '+reward.total+' soal. Kesempatan reward belum terpakai.','sa-hint'));
 }else{
  head.append(text('span',reward.status==='legacy'?'Sesi lama':'Reward sudah diklaim','sa-reward-status'));
  root.append(text('p',reward.status==='legacy'?'Sesi ini dibuat sebelum reward Assessment diaktifkan. Percobaan berikutnya yang memenuhi syarat masih dapat memperoleh reward.':'Retake tetap bisa digunakan untuk latihan. XP dan coins hanya diberikan pada percobaan pertama yang memenuhi syarat.','sa-hint'));
 }
 return root;
}
function createReview(items,subject,goBack){
 const root=el('section',{class:'sa-review sa-review-screen','aria-label':'Review jawaban'});
 let filter='all',selected=(items.find(i=>reviewState(i)==='wrong')||items.find(i=>reviewState(i)==='empty')||items.find(i=>reviewState(i)==='pending')||items[0])?.position;
 const filters=[['all','Semua'],...Object.entries(reviewStates).map(([k,v])=>[k,v.label])];
 const filterBar=el('div',{class:'sa-review-filters','aria-label':'Filter status'});
 const grid=el('div',{class:'sa-review-grid',role:'group','aria-label':'Nomor soal'});
 const count=text('span','','sa-review-count'),detail=el('div',{class:'sa-review-detail','aria-live':'polite'}),nav=el('div',{class:'sa-review-nav'});
 const heading=el('div',{class:'sa-review-heading'},[el('div',{},[text('p','ASSESSMENT · '+subject,'sa-result-kicker'),text('h1','Review jawaban')]),button('Ringkasan hasil',secondary,goBack,'chevron-left')]);
 const filterButtons=filters.map(([id,label])=>{const n=button(label+' · '+items.filter(i=>id==='all'||reviewState(i)===id).length,'sa-review-filter',()=>{filter=id;const list=filtered();if(!list.some(i=>i.position===selected))selected=list[0]?.position;render();});n.dataset.filter=id;filterBar.append(n);return n;});
 function filtered(){return items.filter(i=>filter==='all'||reviewState(i)===filter);}
 function render(focusNumber=false){
  const list=filtered();const item=list.find(i=>i.position===selected);count.textContent=list.length+' dari '+items.length+' soal';
  filterButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  grid.replaceChildren(...list.map(i=>{const status=reviewState(i),n=button(String(i.position),'sa-review-number '+status,()=>{selected=i.position;render(true);});n.dataset.position=i.position;n.dataset.status=status;n.append(controlIcon(reviewStates[status].icon,'sa-review-number-icon'));n.setAttribute('aria-label','Soal '+i.position+', '+reviewStates[status].label);n.setAttribute('aria-pressed',String(i.position===selected));return n;}));
  detail.replaceChildren();nav.replaceChildren();
  if(!item){detail.append(text('p','Tidak ada soal pada kategori ini.','sa-review-empty'));return;}
  const status=reviewState(item),state=reviewStates[status],idx=list.indexOf(item);
  detail.append(el('div',{class:'sa-review-detail-head'},[text('strong','SOAL '+String(item.position).padStart(2,'0')+' / '+items.length),el('span',{class:'sa-review-state '+status},[controlIcon(state.icon),text('span',state.label)])]),text('h2',item.prompt||'Soal','sa-review-prompt'));
  const answer=(label,value,cls)=>el('div',{class:'sa-answer-compare '+cls},[text('small',label),text('strong',value)]);
  const manual=Boolean(item.manualReview||item.needsReview);
  detail.append(el('div',{class:'sa-answer-grid'+(manual?' single':'')},[answer('Jawaban kamu',String(item.answer??'').trim()?String(item.answer):'Belum dijawab',status),!manual?answer('Jawaban yang benar',String(item.correctAnswer||'Tidak tersedia'),'correct'):null]));
  if(manual)detail.append(el('div',{class:'sa-review-explanation'},[text('strong','Status pemeriksaan'),text('p',status==='pending'?'Jawaban tersimpan dan menunggu pemeriksaan manual.':'Open response ini belum dijawab. Tidak ada jawaban yang menunggu pemeriksaan untuk soal ini.')]));
  else detail.append(el('div',{class:'sa-review-explanation'},[text('strong','Pembahasan'),text('p',item.explanation||'Pembahasan belum tersedia.')]));
  const previous=button('Sebelumnya',secondary,()=>{selected=list[idx-1].position;render(true);},'chevron-left'),next=button('Berikutnya',primary,()=>{selected=list[idx+1].position;render(true);},'chevron',{trailing:true,well:true});previous.disabled=idx===0;next.disabled=idx===list.length-1;
  nav.append(previous,text('span',(idx+1)+' dari '+list.length+' soal'),next);
  if(focusNumber)grid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 }
 const legend=el('div',{class:'sa-review-legend'},Object.entries(reviewStates).map(([id,state])=>el('span',{class:id},[controlIcon(state.icon),text('span',state.label)])));
 root.append(heading,el('div',{class:'sa-review-filter-row'},[filterBar,count]),grid,legend,detail,nav);render();return root;
}
// Prioritize actionable learning, not the numeric score or ungraded writing.
export function resultActionPriority(summary, itemCount){
 if(!itemCount)return {reviewPrimary:false,reviewLabel:'Review jawaban'};
 const needsStudy=Number(summary.wrong)>0||Number(summary.unanswered)>0;
 const pending=Number(summary.reviewPending)>0;
 return {reviewPrimary:needsStudy||pending,reviewLabel:needsStudy?'Pelajari jawaban':'Review jawaban'};
}
function renderExamResult(result){
 const s=result.summary,items=[...(result.results||[])].sort((a,b)=>a.position-b.position),hasWriting=Number(s.writingTotal)>0,hasFinal=s.score!=null,score=hasFinal?s.score:s.autoScore,subject=subjectName(),profile=currentProfile(),pending=Number(s.reviewPending)||0;
 const stats=[['Benar',s.correct,'correct'],['Salah',s.wrong,'wrong'],['Belum dijawab',s.unanswered,'empty'],...(hasWriting?[['Menunggu review',pending,'pending']]:[])];
 const hero=el('div',{class:'sa-result-hero'},[el('div',{class:'sa-result-hero-copy'},[el('p',{class:'sa-result-kicker'},[controlIcon('check'),text('span','ASSESSMENT SELESAI')]),el('h1',{tabindex:'-1',text:subject}),text('p','Grade '+profile.grade+' · '+s.total+' soal'),text('p',s.answered+' dari '+s.total+' soal dijawab','sa-result-completion')]),el('div',{class:'sa-result-score-wrap'},[el('div',{class:'sa-result-score'},[text('strong',score==null?'—':String(score)),score!=null?text('span','/100'):null]),text('p',hasFinal?'Nilai akhir':'Nilai otomatis')])]);
 const card=el('section',{class:'sa-result'},[hero,el('div',{class:'sa-result-stats'},stats.map(([label,v,status])=>el('div',{class:status},[controlIcon(reviewStates[status].icon),text('strong',String(v??0)),text('small',label)])))]);
 const reward=resultReward(result.reward,s);if(reward)card.append(reward);
 if(hasWriting&&!hasFinal)card.append(el('div',{class:'sa-result-pending'},[controlIcon('clock'),el('div',{},[text('strong',pending?'Nilai akhir menunggu review':'Nilai akhir belum tersedia'),text('p',(pending?pending+' jawaban open response menunggu pemeriksaan. ':'Tidak ada jawaban open response yang menunggu pemeriksaan. ')+'Nilai otomatis mencakup '+s.autoTotal+' soal otomatis; '+s.writingUnanswered+' open response belum dijawab.')])]));
 card.append(createCompanion(profile,'assessment',1,'learn-result-companion'));
 const workspace=el('div',{class:'sa-result-workspace'},[card]);
 function showSummary(){workspace.replaceChildren(card);window.scrollTo(0,0);card.querySelector('.sa-open-review')?.focus({preventScroll:true});}
 function showReview(){workspace.replaceChildren(createReview(items,subject,showSummary));window.scrollTo(0,0);workspace.querySelector('.sa-review-filter')?.focus({preventScroll:true});}
 const priority=resultActionPriority(s,items.length);
 const review=button(priority.reviewLabel,priority.reviewPrimary?primary:secondary,showReview,'book',{trailing:priority.reviewPrimary});review.classList.add('sa-open-review');review.disabled=!items.length;
 const returnHome=button('Kembali Home',priority.reviewPrimary?secondary:primary,leaveExam,'home',{trailing:!priority.reviewPrimary});
 card.append(el('div',{class:'sa-result-actions'},priority.reviewPrimary?[returnHome,review]:[review,returnHome]));
 const home=button('Kembali Home',secondary,leaveExam,'home');main.replaceChildren(el('section',{class:'signature-learning-screen'},[topbar(home),workspace]));activeExam=null;busy=false;finishing=false;window.scrollTo(0,0);hero.querySelector('h1')?.focus({preventScroll:true});
}
export async function launchExam(profile,subjectId,start,status){if(!api||!profile)return;start.disabled=true;const old=[...start.childNodes];start.textContent='Menyiapkan Assessment…';start.setAttribute('aria-busy','true');status.textContent='';try{const baseline=await captureAchievementBaseline(profile.id);if(!start.isConnected)return;const exam=await api.startExam({profileId:profile.id,subjectId});if(!start.isConnected)return;activeExam=exam;achievementBaseline=baseline;answered=new Set(exam.savedAnswer?[exam.progress.current]:[]);flagged=new Set();busy=false;finishing=false;autoAttempted=false;clearInterval(examTimer);renderExam();examTimer=setInterval(tick,1000);}catch(e){start.disabled=false;start.replaceChildren(...old);start.removeAttribute('aria-busy');status.textContent=errorMessage(e);}}
