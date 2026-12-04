import {apiBase,backendEnabled} from './config.js';
import {createApiClient,ApiError} from './api.js?v=0.5.82';
import {findProfile,findSubject} from './profiles.js';
import {setActionContent,controlIcon} from './signature-ui.js?v=0.11.3';
import {subjectIllustration} from './signature-icons.js?v=0.11.3';
import {captureAchievementBaseline,celebrateSessionAchievements} from './badge-showcase.js?v=0.11.3';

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
function setStatus(message,error=false){const s=document.querySelector('#exam-save-state');if(s){s.textContent=message;s.dataset.error=String(error);}}
function answerValue(){if(!activeExam)return '';return isText(activeExam.question)?document.querySelector('#exam-text-answer')?.value.trim()||'':document.querySelector('.sa-option.selected')?.dataset.choice||'';}
function updateStatus(){if(!activeExam)return;const {current,total}=activeExam.progress;const count=activeExam.answeredCount;const n=document.querySelector('#exam-answered');if(n)n.textContent=count+' / '+total;const bar=document.querySelector('.sa-progress');if(bar){bar.setAttribute('aria-valuenow',String(count));bar.firstElementChild.style.width=(count/total*100)+'%';}
 document.querySelectorAll('.sa-number').forEach(b=>{const pos=Number(b.dataset.position);b.classList.toggle('answered',answered.has(pos));b.classList.toggle('flagged',flagged.has(pos));b.classList.toggle('current',pos===current);if(pos===current)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.setAttribute('aria-label','Soal '+pos+(answered.has(pos)?', terjawab':', belum terjawab')+(flagged.has(pos)?', ditandai':''));});
 const countLabel=document.querySelector('.sa-count-label');if(countLabel)countLabel.textContent=(total-count)+' belum dijawab · '+flagged.size+' ditandai';
 const mark=document.querySelector('.sa-flag');if(mark){mark.setAttribute('aria-pressed',String(flagged.has(current)));setActionContent(mark,flagged.has(current)?'Hapus tanda':'Tandai soal','flag');}
}
function lock(value){busy=value;document.querySelectorAll('.sa-exam button,.sa-exam textarea').forEach(n=>{if(value){n.dataset.wasDisabled=String(n.disabled);n.disabled=true;}else if('wasDisabled' in n.dataset){n.disabled=n.dataset.wasDisabled==='true';delete n.dataset.wasDisabled;}});}
async function persistCurrent(){if(!activeExam)return;let value=answerValue();const q=activeExam.question,old=activeExam.savedAnswer||'';if(!value&&old){const input=document.querySelector('#exam-text-answer');if(input)input.value=old;setStatus('Jawaban sebelumnya dipertahankan. Untuk mengubahnya, isi jawaban baru.');return;}if(!value||value===old)return;
 setStatus('Menyimpan jawaban…');const saved=await api.saveExamAnswer(activeExam.sessionId,{questionId:q.id,answer:value});if(!saved.saved)throw Error('Save not confirmed');activeExam={...activeExam,savedAnswer:value,answeredCount:saved.answeredCount,remainingSeconds:saved.remainingSeconds,expired:saved.expired};answered.add(activeExam.progress.current);updateStatus();setStatus('Jawaban tersimpan');}
async function operate(fn){if(busy||finishing||!activeExam)return;lock(true);try{await fn();}catch(e){setStatus(errorMessage(e),true);}finally{if(activeExam&&!finishing){lock(false);if(remaining()===0&&!autoAttempted)submitExam(true);}}}
async function go(position){if(position<1||position>activeExam.progress.total)return;await operate(async()=>{await persistCurrent();const next=await api.examQuestion(activeExam.sessionId,position-1);activeExam={...activeExam,...next,blueprint:activeExam.blueprint};if(next.savedAnswer)answered.add(position);renderExam();});}
function option(choice){const n=button('','sa-option',()=>operate(async()=>{document.querySelectorAll('.sa-option').forEach(b=>{b.classList.toggle('selected',b===n);b.setAttribute('aria-pressed',String(b===n));});await persistCurrent();}));n.dataset.choice=choice.id;const selected=activeExam.savedAnswer===choice.id;n.classList.toggle('selected',selected);n.setAttribute('aria-pressed',String(selected));n.append(text('span',choice.id,'sa-letter'));if(choice.text)n.append(text('span',choice.text,'sa-option-copy'));if(choice.imageUrl)n.append(el('img',{src:choice.imageUrl,alt:choice.text||'Pilihan '+choice.id,loading:'lazy',referrerpolicy:'no-referrer'}));return n;}
function promptNode(q){const container=el('div',{class:'sa-prompt'}),parts=q.prompt.split('\n\n');let question=q.prompt;if(parts.length>=2&&parts[0].startsWith('📖 ')){const title=parts.shift().slice(3).trim();question=parts.pop();const group=/^Question \d+ of \d+$/.test(parts.at(-1)||'')?parts.pop():'';container.append(el('section',{class:'learn-stimulus'},[el('div',{class:'learn-stimulus-heading'},[controlIcon('info'),text('strong',title),text('small',group)]),text('div',parts.join('\n\n'),'learn-stimulus-text')]));}container.append(text('h2',question,'sa-question-text'));return container;}
function renderExam(){if(!activeExam)return;focusShell();const q=activeExam.question,{current,total}=activeExam.progress;
 const exit=button('Keluar sesi',secondary,requestExit,'logout');
 const hero=el('section',{class:'sa-hero'},[el('div',{class:'sa-hero-main'},[el('div',{class:'learn-subject'},[subjectIllustration(activeExam.subjectId),el('div',{},[text('p','ASSESSMENT','learn-mode'),text('h1',subjectName())])]),el('div',{class:'sa-metric'},[text('small','Terjawab'),el('strong',{id:'exam-answered',text:activeExam.answeredCount+' / '+total})]),el('div',{class:'sa-timer'},[controlIcon('clock'),el('div',{},[text('small','Sisa waktu'),el('strong',{id:'exam-timer',text:clock(remaining())})])])]),el('div',{class:'sa-progress','role':'progressbar','aria-label':'Soal terjawab','aria-valuemin':0,'aria-valuemax':total,'aria-valuenow':activeExam.answeredCount},[el('span')])]);
 const kind=writing(q)?'Open response':q.type==='text'?'Isian singkat':'Pilihan ganda';
 const card=el('section',{class:'sa-question'},[el('div',{class:'sa-question-meta'},[text('strong','Soal '+String(current).padStart(2,'0')+' / '+total),text('span',kind)]),promptNode(q)]);
 if(q.imageUrl)card.append(el('img',{class:'sa-question-image',src:q.imageUrl,alt:'Gambar soal',referrerpolicy:'no-referrer'}));
 if(isText(q)){const input=el('textarea',{id:'exam-text-answer',rows:writing(q)?5:2,maxlength:writing(q)?1000:500,placeholder:'Tulis jawabanmu di sini','aria-label':'Jawaban kamu'});input.value=activeExam.savedAnswer||'';input.addEventListener('input',()=>setStatus('Perubahan belum disimpan'));card.append(el('label',{for:'exam-text-answer',class:'sa-label',text:'Jawaban kamu'}),input);if(writing(q))card.append(text('p','Jawaban ini akan diperiksa setelah Assessment. Nilai akhir menunggu review.','sa-hint'));}
 else{const options=el('div',{class:'sa-options'+(q.type==='image-choice'?' image-options':q.choices.some(c=>c.text?.length>55)?' long-options':'')});q.choices.forEach(c=>options.append(option(c)));card.append(options);}
 const mark=button('Tandai soal','sig-button sig-button-secondary sa-flag',()=>{if(flagged.has(current))flagged.delete(current);else flagged.add(current);updateStatus();},'flag');
 const prev=button('Sebelumnya',secondary,()=>go(current-1),'chevron-left');prev.disabled=current===1;
 const next=button('Berikutnya',primary,()=>go(current+1),'chevron',{trailing:true,well:true});next.disabled=current===total;
 const finish=button('Review & submit',primary,requestSubmit,'check',{trailing:true});
 const nav=el('section',{class:'sa-navigation'},[el('span',{id:'exam-save-state',role:'status',text:activeExam.savedAnswer?'Jawaban tersimpan':'Jawaban belum diisi'}),el('div',{class:'sa-nav-buttons'},[mark,prev,current===total?finish:next])]);
 const grid=el('div',{class:'sa-number-grid'});for(let pos=1;pos<=total;pos++){const n=button(String(pos),'sa-number',()=>go(pos));n.dataset.position=pos;grid.append(n);}
 const side=el('aside',{class:'sa-sidebar'},[text('h2','Navigasi soal'),text('p','','sa-count-label'),grid,el('div',{class:'sa-legend'},[['answered','Terjawab'],['current','Soal saat ini'],['flagged','Ditandai']].map(([cls,label])=>el('span',{},[el('i',{class:cls}),text('span',label)]))),text('p','Jawaban dan pembahasan baru ditampilkan setelah submit.','sa-hint'),button('Review & submit','sig-button sig-button-primary sa-submit',requestSubmit,'check',{trailing:true})]);
 const screen=el('section',{class:'signature-learning-screen sa-exam'},[topbar(exit),el('div',{class:'sa-workspace'},[hero,el('div',{class:'sa-columns'},[el('div',{class:'sa-main'},[card,nav]),side])])]);main.replaceChildren(screen);updateStatus();tick();window.scrollTo(0,0);}
function modal(title,description,actions){const existing=document.querySelector('.sa-dialog');if(existing)existing.remove();const d=el('dialog',{class:'sa-dialog','aria-label':title},[text('h2',title),text('p',description),el('div',{class:'sa-dialog-actions'},actions)]);d.addEventListener('close',()=>d.remove());document.querySelector('.sa-exam')?.append(d);d.showModal();return d;}
function requestExit(){if(busy||finishing||!activeExam)return;let d;d=modal('Keluar dari Assessment?','Sesi tidak dapat dilanjutkan dari Home. Jawaban yang telah disimpan tetap tercatat, dan waktu sesi tidak dihentikan.',[button('Keluar sesi',secondary,()=>{d.close();leaveExam();},'logout'),button('Lanjut mengerjakan',primary,()=>d.close(),'chevron',{trailing:true})]);}
export function guardExamNavigation(){if(!activeExam||!document.querySelector('.sa-exam'))return false;history.replaceState(null,'','#/'+currentProfile()?.id+'/home');requestExit();return true;}
export function examInProgress(){return Boolean(activeExam&&!finishing&&document.querySelector('.sa-exam'));}
function leaveExam(){clearInterval(examTimer);activeExam=null;finishing=false;busy=false;achievementBaseline=null;document.body.classList.remove('signature-learning','signature-assessment','exam-mode-active');location.hash='#/'+(currentProfile()?.id||'bian')+'/home';window.dispatchEvent(new HashChangeEvent('hashchange'));}
async function requestSubmit(){if(activeExam&&remaining()===0){await submitExam(true);return;}await operate(async()=>{await persistCurrent();const total=activeExam.progress.total,count=activeExam.answeredCount;let d;d=modal('Periksa sebelum submit',count+' dari '+total+' soal terjawab. '+(total-count)+' belum dijawab, '+flagged.size+' ditandai. Setelah submit, jawaban tidak dapat diubah.',[button('Kembali ke soal',secondary,()=>d.close(),'chevron-left'),button('Submit Assessment',primary,()=>{d.close();submitExam(false);},'check',{trailing:true})]);});}
function tick(){if(!activeExam||finishing)return;const s=remaining(),n=document.querySelector('#exam-timer');if(n){n.textContent=clock(s);n.closest('.sa-timer').classList.toggle('warning',s<=300);}if(!s&&!busy&&!autoAttempted)submitExam(true);}
async function submitExam(auto=false){if(!activeExam||finishing||busy)return;if(auto)autoAttempted=true;finishing=true;lock(true);document.querySelector('.sa-dialog')?.close();setStatus(auto?'Waktu habis. Mengirim Assessment…':'Mengirim Assessment…');try{try{await persistCurrent();}catch(e){if(!(e instanceof ApiError&&e.code==='EXAM_TIME_EXPIRED'))throw e;}const result=await api.finishExam(activeExam.sessionId);clearInterval(examTimer);renderExamResult(result);const baseline=achievementBaseline;achievementBaseline=null;celebrateSessionAchievements(currentProfile()?.id,baseline,main.querySelector('.sa-result'));}catch(e){finishing=false;lock(false);setStatus(errorMessage(e)+' Gunakan Review & submit untuk mencoba kembali.',true);}}
function renderExamReward(card,reward){
 if(!reward)return;
 if(reward.eligible){
  card.append(el('div',{class:'exam-result-rewards'},[
   text('span',`+${reward.xpEarned} XP`),
   text('span',`+${reward.coinsEarned} coins`),
  ]));
  if(Number(reward.policyVersion)>=2){
   const breakdown=`Effort +${reward.effortXp} XP / +${reward.effortCoins} coins · Completion +${reward.completionXp} XP / +${reward.completionCoins} coins · Auto Accuracy +${reward.accuracyXp} XP / +${reward.accuracyCoins} coins.`;
   card.append(text('p',`${breakdown} Open response yang dijawab ikut Effort & Completion. Reward hanya diberikan pada percobaan pertama yang memenuhi syarat.`,`exam-result-reward-note`));
  }else{
   card.append(text('p',`Termasuk +${reward.completionXp} XP completion bonus. Reward Assessment hanya diberikan pada percobaan pertama yang memenuhi syarat.`,`exam-result-reward-note`));
  }
  return;
 }
 if(reward.status==='incomplete'){
  card.append(text('p',`Belum ada XP atau coins. Jawab minimal ${reward.completionThreshold} dari ${reward.total} soal untuk mengaktifkan reward Assessment. Kesempatan reward belum terpakai dan masih bisa didapat pada percobaan berikutnya.`,`exam-result-reward-note is-retake`));
  return;
 }
 if(reward.status==='legacy'){
  card.append(text('p','Sesi ini dibuat sebelum reward Assessment diaktifkan. Percobaan berikutnya yang memenuhi syarat tetap bisa mendapat XP dan coins.','exam-result-reward-note is-retake'));
  return;
 }
 card.append(text('p','Retake tetap bisa dipakai untuk latihan, tetapi XP dan coins hanya diberikan pada percobaan pertama Assessment yang memenuhi syarat.','exam-result-reward-note is-retake'));
}


function renderExamResult(result){const s=result.summary,hasWriting=s.writingTotal>0,score=hasWriting?s.autoScore:s.score;const subject=subjectName();const card=el('section',{class:'sa-result'},[el('div',{class:'sa-result-hero'},[controlIcon('check'),text('p','ASSESSMENT SELESAI'),text('h1',subject),text('strong',score===null?'Menunggu review':String(score)+' / 100','sa-result-score'),text('p',hasWriting?'Nilai otomatis · nilai akhir menunggu review':'Nilai akhir')]),el('div',{class:'sa-result-stats'},[['Benar',s.correct],['Salah',s.wrong],['Belum dijawab',s.unanswered],...(hasWriting?[['Menunggu review',s.reviewPending]]:[])].map(([label,v])=>el('div',{},[text('strong',String(v)),text('small',label)])))]);
 renderExamReward(card,result.reward);if(hasWriting)card.append(text('p',s.writingAnswered+' dari '+s.writingTotal+' open response tersimpan untuk review. Nilai otomatis hanya mencakup '+s.autoTotal+' soal otomatis.','sa-hint'));
 const review=el('section',{class:'sa-review'},[text('h2','Review jawaban')]);for(const item of result.results){const status=!item.answer?'Belum dijawab':item.manualReview?'Menunggu review':item.correct?'Benar':'Belum tepat';const detail=el('details',{class:'sa-review-item'},[el('summary',{},[text('span','Soal '+item.position),text('strong',status)]),el('div',{class:'sa-review-body'},[text('p',item.prompt),text('p','Jawaban kamu: '+(item.answer||'—')),!item.manualReview?text('p','Jawaban benar: '+(item.correctAnswer||'—')):null,!item.manualReview&&item.explanation?text('p',item.explanation):null])]);review.append(detail);}card.append(review,button('Kembali Home',primary,leaveExam,'home',{trailing:true}));main.replaceChildren(el('section',{class:'signature-learning-screen'},[topbar(null),el('div',{class:'sa-result-workspace'},[card])]));activeExam=null;busy=false;finishing=false;window.scrollTo(0,0);}
export async function launchExam(profile,subjectId,start,status){if(!api||!profile)return;start.disabled=true;const old=[...start.childNodes];start.textContent='Menyiapkan Assessment…';start.setAttribute('aria-busy','true');status.textContent='';try{const baseline=await captureAchievementBaseline(profile.id);if(!start.isConnected)return;const exam=await api.startExam({profileId:profile.id,subjectId});if(!start.isConnected)return;activeExam=exam;achievementBaseline=baseline;answered=new Set(exam.savedAnswer?[exam.progress.current]:[]);flagged=new Set();busy=false;finishing=false;autoAttempted=false;clearInterval(examTimer);renderExam();examTimer=setInterval(tick,1000);}catch(e){start.disabled=false;start.replaceChildren(...old);start.removeAttribute('aria-busy');status.textContent=errorMessage(e);}}
