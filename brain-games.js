import {createArcadeSound} from './brain-games-audio.js?v=0.19.0.1';
import {controlIcon,setActionContent} from './signature-ui.js?v=0.11.4';
import {arcadeStatus,arcadeCount,arcadeLabel,keypadValue,validArcadeAnswer,arcadeSeconds,nextStreak,arcadeAchievement,arcadeReceipt} from './brain-games-model.js?v=0.19.0.1';
import {apiBase,backendEnabled} from './config.js';
import {findProfile} from './profiles.js';

const SESSION_KEY='ubaybian:family-session:v1';
let activeReactor=null;

function sessionToken(){try{return localStorage.getItem(SESSION_KEY)||'';}catch{return '';}}
async function call(path,options={}){
  if(!backendEnabled)throw new Error('Backend belum aktif.');
  const headers=new Headers(options.headers||{});
  headers.set('Accept','application/json');
  if(options.body)headers.set('Content-Type','application/json');
  const token=sessionToken();if(token)headers.set('Authorization',`Bearer ${token}`);
  const response=await fetch(`${apiBase}${path}`,{cache:'no-store',...options,headers});
  let data=null;try{data=await response.json();}catch{}
  if(!response.ok)throw new Error(data?.message||'Layanan game belum tersedia.');
  return data;
}
function profileFromHash(){return findProfile(location.hash.replace(/^#\/?/,'').split('/')[0]);}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function button(label,cls,fn){const node=el('button',cls,label);node.type='button';if(fn)node.addEventListener('click',fn);return node;}
function randomInt(min,max){return Math.floor(Math.random()*(max-min+1))+min;}
function clamp(value,min,max){return Math.max(min,Math.min(max,value));}

export function openMathReactor(profile){
  if(activeReactor||document.querySelector('dialog[open]'))return;

  let sessionId='';
  let timerId=null;
  let flashTimer=null,pulseTimer=null,countdownTimer=null,deadline=0,streak=0,bestStreak=0,scoreFrame=null;
  const audio=createArcadeSound();
  let timeLeft=60;
  let scoreValue=0,wrongCount=0,xpFrame=null,pending=null,requestController=null;
  let correctAnswer=0,challengeIndex=0;
  let playing=false;
  let saving=false;
  let bestScore=null;
  let dailyXp=null;
  let dailyCap=null;
  let remainingDailyXp=null;
  let previousBodyOverflow=document.body.style.overflow;
  const opener=document.activeElement,route=location.hash,ownerToken=sessionToken();let closed=false,starting=false,statusLoading=false;

  const overlay=el('dialog','reactor-overlay signature-arcade');
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Speed Math Reactor');
  const shell=el('section','reactor-shell');
  const top=el('header','reactor-top');
  const brand=el('div','reactor-brand');
  const brandText=el('div','');
  brandText.append(el('p','reactor-kicker','UBAYBIAN ARCADE'),el('h2','reactor-title','Speed Math Reactor'),el('p','reactor-subtitle','Speed challenge · '+profile.name+' · Grade '+profile.grade));
  const bolt=el('div','reactor-bolt');bolt.append(controlIcon('flame'));brand.append(bolt,brandText);
  const closeBtn=button('×','reactor-close',()=>close());closeBtn.setAttribute('aria-label','Tutup Math Reactor');
  const soundToggle=button('','arcade-sound-toggle',()=>{audio.set({enabled:!audio.preferences.enabled});audio.unlock();syncSound();if(audio.preferences.enabled)audio.play('tap');});
  const volumeWrap=el('label','arcade-volume','Volume'),volume=el('input');volume.type='range';volume.min='0';volume.max='100';volume.step='5';volume.setAttribute('aria-label','Volume suara arcade');const volumeValue=el('output');volumeWrap.append(volume,volumeValue);
  volume.addEventListener('input',()=>{audio.set({volume:Number(volume.value)});audio.unlock();syncSound();});
  volume.addEventListener('change',()=>audio.play('tap'));
  function syncSound(){const p=audio.preferences;soundToggle.textContent=p.enabled?'🔊':'🔇';soundToggle.setAttribute('aria-label',p.enabled?'Matikan suara arcade':'Aktifkan suara arcade');soundToggle.setAttribute('aria-pressed',String(p.enabled));soundToggle.title=p.enabled?'Sound on':'Sound off';volume.value=String(p.volume);volumeValue.textContent=p.volume+'%';volume.disabled=!p.enabled||!audio.supported;soundToggle.disabled=!audio.supported;}
  syncSound();const topActions=el('div','arcade-top-actions');topActions.append(volumeWrap,soundToggle,closeBtn);top.append(brand,topActions);
  const stage=el('div','reactor-stage');
  shell.append(top,stage);overlay.append(shell);document.body.append(overlay);document.body.style.overflow='hidden';

  /* Ready */
  const ready=el('section','reactor-view reactor-ready');
  const readyTitle='Ready, Player?'
  const readyCopy='Taklukkan tantangan hitung cepat dalam 60 detik. Siap menyalakan reactor?';
  const chips=el('div','reactor-mission-chips');
  const chip=(label,value,icon)=>{const n=el('div','reactor-chip'),head=el('small');head.append(controlIcon(icon),el('span','',label));const strong=el('strong','',value);n.append(head,strong);return {n,strong};};const durationChip=chip('TIME · Waktu','60s','clock'),bestChip=chip('BEST · Rekor','—','trophy'),rewardChip=chip('REWARD · Per benar','+1 XP','star');chips.append(durationChip.n,bestChip.n,rewardChip.n);
  const xpCard=el('div','reactor-xp-card');
  const xpRow=el('div','reactor-xp-row');const xpLabel=el('span','','Game XP hari ini');const xpValue=el('strong','','— XP');xpRow.append(xpLabel,xpValue);
  const xpTrack=el('div','reactor-xp-track');xpTrack.setAttribute('role','progressbar');xpTrack.setAttribute('aria-label','XP game hari ini');xpTrack.setAttribute('aria-valuemin','0');xpTrack.setAttribute('aria-valuemax','100');const xpFill=el('div','reactor-xp-fill');xpTrack.append(xpFill);xpCard.append(xpRow,xpTrack);
  const readyStatus=el('p','reactor-save-note','Memuat data permainan…');
  const startBtn=button('Mulai misi','reactor-main-btn',()=>startMission(startBtn,readyStatus));startBtn.disabled=true;setActionContent(startBtn,'START MISSION','arrow',{trailing:true});const retryStatus=button('Coba lagi','arcade-retry',()=>loadStatus());retryStatus.hidden=true;const hero=el('div','arcade-ready-hero'),copy=el('div','arcade-hero-copy'),art=el('div','arcade-art');copy.append(el('p','arcade-eyebrow','MISSION 01 / SPEED MATH'),el('h3','',readyTitle),el('p','reactor-ready-copy',readyCopy));const img=el('img');img.src=profile.id==='bian'?'assets/companion-bian-focus.svg':'assets/companion-ubay-focus.svg';img.alt='';art.setAttribute('aria-hidden','true');art.append(el('span','arcade-math-mark','+'),img,el('span','arcade-math-mark','−'));const platform=el('span','arcade-platform');art.append(platform);hero.append(art,copy);const readyActions=el('div','arcade-ready-actions');readyStatus.setAttribute('role','status');readyActions.append(startBtn,retryStatus,readyStatus);ready.append(hero,chips,xpCard,readyActions);

  /* Playing */
  const play=el('section','reactor-view reactor-play');play.hidden=true;
  const hud=el('div','reactor-hud');
  const scoreStat=el('div','reactor-stat');scoreStat.append(el('span','reactor-stat-label','SCORE · Benar'));const scoreText=el('span','reactor-stat-value','0');scoreStat.append(scoreText);
  const timerWrap=el('div','reactor-timer-wrap');const timer=el('div','reactor-timer');timer.style.setProperty('--progress','100');const timerCore=el('div','reactor-timer-core');const timerInside=el('div','');const timerNumber=el('div','reactor-timer-number','60');timerInside.append(timerNumber,el('span','reactor-timer-unit','detik'));timerCore.append(timerInside);timer.append(timerCore);timerWrap.append(timer);
  const bestStat=el('div','reactor-stat right');bestStat.append(el('span','reactor-stat-label','BEST · Rekor'));const bestText=el('span','reactor-stat-value','—');bestStat.append(bestText);
  hud.append(scoreStat,timerWrap,bestStat);
  const finalLabel=el('div','reactor-final-label','');
  const questionCard=el('div','reactor-question-card'),challenge=el('div','arcade-challenge','CHALLENGE 01'),question=el('div','reactor-question','');
  const avatar=el('img','arcade-play-avatar');avatar.src=img.src;avatar.alt='';
  const missionLabel=el('div','arcade-mission-label');missionLabel.append(avatar,el('span','','MISSION ACTIVE'),el('span','arcade-live-dot'));
  const input=el('input','reactor-input');input.type='text';input.readOnly=true;input.inputMode='none';input.autocomplete='off';input.placeholder='—';input.setAttribute('aria-label','Jawaban Speed Math');input.setAttribute('aria-describedby','arcade-input-help');
  const help=el('p','arcade-input-help','Masukkan jawabanmu');help.id='arcade-input-help';
  const reaction=el('div','arcade-reaction'),reactionArt=el('img');reactionArt.src=img.src;reactionArt.alt='';const reactionText=el('span','','Fokus dan jawab dengan teliti.');reaction.append(reactionArt,reactionText);
  questionCard.append(challenge,question,input,help,reaction);
  const answerDock=el('div','reactor-answer-dock'),keypad=el('div','arcade-keypad');keypad.setAttribute('role','group');keypad.setAttribute('aria-label','Keypad angka');
  const keys=['1','2','3','4','5','6','7','8','9','clear','0','back'];
  const keyButtons=keys.map(key=>{const b=button(key==='clear'?'C':key==='back'?'⌫':key,'arcade-key',()=>applyKey(key));b.dataset.key=key;b.setAttribute('aria-label',key==='clear'?'Hapus semua':key==='back'?'Hapus satu angka':key);if(key==='clear'||key==='back')b.classList.add('arcade-key-tool');keypad.append(b);return b;});
  const submit=button('SUBMIT','reactor-submit',submitAnswer);setActionContent(submit,'SUBMIT · Jawab','arrow',{trailing:true});
  const playMeta=el('div','reactor-play-meta');const xpDuring=el('span','','Game XP hari ini: —');playMeta.append(xpDuring,el('span','reactor-key','Keyboard / Enter ↵'));
  const flash=el('div','reactor-flash','');flash.setAttribute('role','status');flash.setAttribute('aria-live','polite');
  const arena=el('div','arcade-arena'),controls=el('div','arcade-controls');controls.append(keypad,submit);answerDock.append(questionCard,controls);const countdown=el('div','arcade-countdown'),countdownNumber=el('strong','','3');countdown.setAttribute('role','status');countdown.setAttribute('aria-live','polite');countdown.append(countdownNumber,el('span','','GET READY'));countdown.hidden=true;
  arena.append(answerDock,flash,countdown);
  const combo=el('div','arcade-combo'),comboText=el('span','','COMBO · 0');combo.append(controlIcon('flame'),comboText);combo.dataset.hot='false';combo.setAttribute('aria-live','polite');
  play.append(missionLabel,hud,combo,finalLabel,arena,playMeta);

  /* Result */
  const result=el('section','reactor-view reactor-result');result.hidden=true;
  const complete=el('div','reactor-complete-badge','MISSION COMPLETE');
  const resultTitle=el('h3','','Good game!');
  const resultScore=el('div','reactor-result-score','0');
  const resultCaption=el('p','reactor-result-caption','SCORE · jawaban benar');
  const newBestBadge=el('div','reactor-new-best','Rekor pribadi baru!');newBestBadge.hidden=true;
  const resultGrid=el('div','reactor-result-grid');
  const bestCard=metricCard('Rekor terbaik','—');const xpCardResult=metricCard('XP didapat','—');const dailyCard=metricCard('XP hari ini','—');
  const comboCard=metricCard('Combo terbaik sesi','0');xpCardResult.card.classList.add('arcade-reward-card');comboCard.card.classList.add('arcade-combo-result');
  const dailyMeter=el('div','arcade-reward-meter'),dailyFill=el('span');dailyMeter.setAttribute('aria-hidden','true');dailyMeter.append(dailyFill);dailyCard.card.append(dailyMeter);resultGrid.append(bestCard.card,xpCardResult.card,dailyCard.card,comboCard.card);
  const performancePanel=el('section','arcade-performance'),performanceHead=el('div','arcade-performance-head'),attemptLabel=el('span','','0 jawaban');performanceHead.append(el('span','','Performa misi'),attemptLabel);
  const performanceTrack=el('div','arcade-performance-track'),correctFill=el('span','arcade-performance-correct'),wrongFill=el('span','arcade-performance-wrong');performanceTrack.setAttribute('aria-hidden','true');performanceTrack.append(correctFill,wrongFill);
  const performanceLabels=el('div','arcade-performance-labels'),correctLabel=el('span'),wrongLabel=el('span'),accuracyLabel=el('span');performanceLabels.append(correctLabel,wrongLabel,accuracyLabel);performancePanel.append(performanceHead,performanceTrack,performanceLabels);
  const resultActions=el('div','reactor-result-actions');const replay=button('Main Lagi','reactor-main-btn',()=>startMission(replay,resultNote));const done=button('Selesai','reactor-ghost-btn',()=>close());resultActions.append(replay,done);
  const retrySave=button('Konfirmasi ulang hasil','arcade-retry arcade-save-retry',()=>persistResult());retrySave.hidden=true;
  const resultNote=el('p','reactor-save-note','');resultNote.setAttribute('role','status');const resultHero=el('div','arcade-result-hero'),resultCopy=el('div','arcade-result-copy'),scoreBlock=el('div','arcade-score-block');const resultArt=el('img','arcade-result-avatar');resultArt.src=img.src;resultArt.alt='';const victoryArt=el('div','arcade-victory-art'),victoryIcon=el('span','arcade-victory-icon');victoryIcon.setAttribute('aria-hidden','true');victoryIcon.append(controlIcon('star'));victoryArt.append(resultArt,victoryIcon);
  const resultMessage=el('p','','Reactor selesai. Terus asah kemampuanmu!'),achievementNote=el('p','arcade-achievement-note');achievementNote.hidden=true;resultCopy.append(complete,resultTitle,resultMessage,newBestBadge,achievementNote);scoreBlock.append(resultScore,resultCaption);resultHero.append(victoryArt,resultCopy,scoreBlock);result.append(resultHero,resultGrid,performancePanel,resultActions,retrySave,resultNote);

  stage.append(ready,play,result);
  activeReactor={close};

  function applyKey(key){if(!playing||closed||expired())return;audio.unlock();const next=keypadValue(input.value,key);if(next!==input.value){input.value=next;audio.play('tap');}submit.disabled=!validArcadeAnswer(input.value);input.focus({preventScroll:true});}
  overlay.addEventListener('keydown',event=>{if(!playing||closed||event.ctrlKey||event.altKey||event.metaKey||event.isComposing||event.target===volume||event.target===soundToggle||event.target===closeBtn)return;if(/^[0-9]$/.test(event.key)||['Backspace','Delete'].includes(event.key)){event.preventDefault();if(!event.repeat)applyKey(event.key==='Backspace'?'back':event.key==='Delete'?'clear':event.key);}else if(event.key==='Enter'&&event.target===input){event.preventDefault();if(!event.repeat)submitAnswer();}});
  overlay.addEventListener('click',(event)=>{if(event.target===overlay)close();});
  const onKey=(event)=>{if(event.key==='Escape'&&overlay.open){event.preventDefault();close();}};overlay.addEventListener('cancel',e=>{e.preventDefault();close();});const onRoute=()=>{if(!stillHere())close(true);};const onVisibility=()=>{if(document.hidden)audio.stop();else if(playing)tick();};document.addEventListener('visibilitychange',onVisibility);document.addEventListener('keydown',onKey);window.addEventListener('hashchange',onRoute);window.addEventListener('storage',onRoute);

  try{overlay.showModal();closeBtn.focus({preventScroll:true});}catch{close(true);return;}
  loadStatus();

  function metricCard(label,value){const card=el('div','reactor-result-card');card.append(el('span','',label));const strong=el('strong','',value);card.append(strong);return {card,value:strong};}

  function updateXpBar(){
    const valid=dailyXp!==null&&dailyCap!==null&&dailyCap>0,percent=valid?clamp(Math.round(dailyXp/dailyCap*100),0,100):0;
    xpValue.textContent=valid?dailyXp+' / '+dailyCap+' XP':'— XP';xpFill.style.width=percent+'%';if(valid)xpTrack.setAttribute('aria-valuenow',String(percent));else xpTrack.removeAttribute('aria-valuenow');
    xpDuring.textContent='Game XP hari ini: '+(valid?dailyXp+'/'+dailyCap:'—');
  }

  async function loadStatus(){
    if(closed||statusLoading)return;statusLoading=true;retryStatus.hidden=true;startBtn.disabled=true;readyStatus.classList.remove('error');readyStatus.textContent='Memuat data permainan…';
    try{
      const state=arcadeStatus(await boundedCall('/v1/games/'+encodeURIComponent(profile.id)+'/status'));if(!stillHere())return;
      bestScore=state.best;dailyXp=state.xp;dailyCap=state.cap;remainingDailyXp=state.remaining;
      bestChip.strong.textContent=arcadeLabel(bestScore);bestText.textContent=arcadeLabel(bestScore);updateXpBar();
      readyStatus.textContent=state.remaining===0?'Batas XP hari ini tercapai. Kamu tetap bisa bermain.':'Siap bermain? Mulai saat kamu siap.';
      startBtn.disabled=false;
    }catch(error){if(!closed){readyStatus.textContent=error.message;readyStatus.classList.add('error');retryStatus.hidden=false;}}finally{statusLoading=false;}
  }

  async function startMission(trigger,note){
    if(closed||playing||saving||starting||pending)return;if(sessionToken()!==ownerToken){note.textContent='Sesi akun berubah. Tutup dan buka kembali game.';return;}starting=true;audio.stop();audio.unlock();audio.play('activation');
    trigger.disabled=true;note.textContent='Menyiapkan misi…';note.classList.remove('error');
    try{
      const data=await boundedCall(`/v1/games/${encodeURIComponent(profile.id)}/start`,{method:'POST',body:JSON.stringify({gameId:'speed-math'})});
      if(!stillHere())return;if(!data?.sessionId||data.gameId!=='speed-math')throw new Error('Sesi permainan belum tersedia.');sessionId=data.sessionId;remainingDailyXp=arcadeCount(data.remainingDailyXp)??remainingDailyXp;timeLeft=60;scoreValue=0;wrongCount=0;challengeIndex=0;streak=0;bestStreak=0;playing=false;deadline=0;if(scoreFrame!==null)cancelAnimationFrame(scoreFrame);scoreFrame=null;if(xpFrame!==null)cancelAnimationFrame(xpFrame);xpFrame=null;
      ready.hidden=true;result.hidden=true;play.hidden=false;input.disabled=true;keyButtons.forEach(b=>b.disabled=true);submit.disabled=true;input.value='';question.textContent='';comboText.textContent='COMBO · 0';combo.dataset.hot='false';reactionText.textContent='Fokus dan jawab dengan teliti.';flash.textContent='';flash.className='reactor-flash';scoreText.textContent='0';bestText.textContent=arcadeLabel(bestScore);finalLabel.textContent='';
      play.classList.remove('is-warning','is-critical','flash-correct','flash-wrong');timerNumber.textContent='60';timer.style.setProperty('--progress','100');
      xpDuring.textContent='Sisa XP game hari ini: '+arcadeLabel(remainingDailyXp);
      countdown.hidden=false;countdownNumber.textContent='3';audio.play('count');let step=3;
      const advance=()=>{if(!stillHere()){close(true);return;}step--;countdownNumber.textContent=step>0?String(step):'GO!';audio.play(step>0?'count':'go');if(step>0){countdownTimer=setTimeout(advance,1000);return;}countdownTimer=setTimeout(()=>{countdownTimer=null;if(!stillHere()){close(true);return;}countdown.hidden=true;playing=true;starting=false;deadline=performance.now()+60000;input.disabled=false;keyButtons.forEach(b=>b.disabled=false);nextQuestion();timerId=setInterval(tick,100);},350);};
      countdownTimer=setTimeout(advance,1000);
    }catch(error){if(!closed){trigger.disabled=false;note.textContent=error.message;note.classList.add('error');}}finally{if(countdownTimer===null)starting=false;}
  }

  function stillHere(){return !closed&&location.hash===route&&sessionToken()===ownerToken;}
  async function boundedCall(path,options={}){const c=new AbortController();requestController=c;const timeout=setTimeout(()=>c.abort(),12000);try{return await call(path,{...options,signal:c.signal});}finally{clearTimeout(timeout);if(requestController===c)requestController=null;}}
  function expired(){if(!stillHere()){close(true);return true;}if(playing&&performance.now()>=deadline){finishMission();return true;}return false;}
  function tick(){
    if(!playing)return;if(!stillHere()){close(true);return;}const previous=timeLeft;timeLeft=arcadeSeconds(deadline,performance.now());if(timeLeft===previous)return;timerNumber.textContent=String(timeLeft);timer.style.setProperty('--progress',String((timeLeft/60)*100));
    play.classList.toggle('is-warning',timeLeft<=10&&timeLeft>5);play.classList.toggle('is-critical',timeLeft<=5);
    finalLabel.textContent=timeLeft<=10&&timeLeft>0?timeLeft+' DETIK TERAKHIR':'';
    if(timeLeft>0&&timeLeft<=5&&!document.hidden)audio.play('final');
    if(timeLeft<=0)finishMission();
  }

  function nextQuestion(){
    const op=Math.random()<.5?'+':'−';let a=randomInt(1,50),b=randomInt(1,50);if(op==='−'&&b>a)[a,b]=[b,a];correctAnswer=op==='+'?a+b:a-b;
    challengeIndex++;challenge.textContent='CHALLENGE '+String(challengeIndex).padStart(2,'0');question.textContent=`${a} ${op} ${b} = ?`;question.classList.remove('is-entering');void question.offsetWidth;question.classList.add('is-entering');input.value='';submit.disabled=true;requestAnimationFrame(()=>{if(playing&&!closed)input.focus({preventScroll:true});});
  }

  function submitAnswer(){
    if(!playing||closed||expired())return;audio.unlock();const raw=input.value.trim();if(!validArcadeAnswer(raw)){input.focus({preventScroll:true});return;}
    const correct=Number(raw)===correctAnswer;streak=nextStreak(streak,correct);bestStreak=Math.max(bestStreak,streak);comboText.textContent=streak>=3?streak+' COMBO! · Keep it up!':'COMBO · '+streak;combo.dataset.hot=String(streak>=3);
    if(correct){scoreValue+=1;audio.play(streak>=3&&streak%3===0?'combo':'correct');reactionText.textContent=streak>=3?'Amazing! Teruskan!':'Nice! Jawaban tepat.';scoreText.textContent=String(scoreValue);scoreText.classList.remove('reactor-score-pop');void scoreText.offsetWidth;scoreText.classList.add('reactor-score-pop');showFlash('CORRECT! +1 skor','correct');pulseArena('correct');}
    else{wrongCount++;audio.play('wrong');reactionText.textContent='Tidak apa-apa, lanjut!';showFlash('KEEP GOING! Belum tepat.','wrong');pulseArena('wrong');}
    xpDuring.textContent='Sisa XP game saat mulai: '+arcadeLabel(remainingDailyXp);nextQuestion();
  }

  function showFlash(message,kind){
    if(flashTimer)clearTimeout(flashTimer);flash.textContent=message;flash.className=`reactor-flash ${kind} show`;flashTimer=setTimeout(()=>{flash.className='reactor-flash';flash.textContent='';},650);
  }
  function pulseArena(kind){if(pulseTimer)clearTimeout(pulseTimer);play.classList.remove('flash-correct','flash-wrong');void play.offsetWidth;play.classList.add(kind==='correct'?'flash-correct':'flash-wrong');pulseTimer=setTimeout(()=>play.classList.remove('flash-correct','flash-wrong'),360);}

  async function finishMission(){
    if(!playing)return;playing=false;audio.stop();audio.play('complete');if(timerId){clearInterval(timerId);timerId=null;}timeLeft=0;timerNumber.textContent='0';timer.style.setProperty('--progress','0');input.blur();input.disabled=true;keyButtons.forEach(b=>b.disabled=true);submit.disabled=true;finalLabel.textContent='';
    const previousBest=bestScore;pending=Object.freeze({sessionId,score:scoreValue,previousBest});const local=arcadeAchievement({correct:scoreValue,wrong:wrongCount,combo:bestStreak});
    resultCaption.textContent='SCORE · jawaban benar';resultHero.dataset.record='false';resultHero.dataset.celebrate='false';newBestBadge.hidden=true;achievementNote.hidden=true;xpCardResult.card.dataset.reward='false';dailyFill.style.width='0%';renderAchievement(local);bestCard.value.textContent='—';xpCardResult.value.textContent='—';dailyCard.value.textContent='—';ready.hidden=true;play.hidden=true;result.hidden=false;resultScore.textContent=String(scoreValue);comboCard.value.textContent=String(bestStreak);resultNote.textContent='Menyimpan hasil misi…';resultNote.classList.remove('error');replay.disabled=true;done.disabled=true;retrySave.hidden=true;resultHero.dataset.save='pending';
    await persistResult();
  }
  async function persistResult(){
    if(saving||!pending||!stillHere())return;saving=true;const snapshot=pending;retrySave.hidden=true;replay.disabled=true;done.disabled=true;resultNote.classList.remove('error');resultNote.textContent='Mengonfirmasi hasil misi…';resultHero.dataset.save='pending';
    try{
      const data=await boundedCall(`/v1/games/${encodeURIComponent(profile.id)}/finish`,{method:'POST',body:JSON.stringify({sessionId:snapshot.sessionId,score:snapshot.score})});
      if(!stillHere()||pending!==snapshot)return;
      const receipt=arcadeReceipt(data,snapshot.score);if(!receipt)throw new Error('Respons penyimpanan belum lengkap.');const {xpEarned,score:confirmedScore}=receipt;const savedScore=confirmedScore;
      let saved=arcadeStatus(data);if(saved.best===null||saved.xp===null){try{saved=arcadeStatus(await boundedCall('/v1/games/'+encodeURIComponent(profile.id)+'/status'));}catch{}}
      if(!stillHere()||pending!==snapshot)return;
      pending=null;resultHero.dataset.save='confirmed';bestScore=saved.best;dailyXp=saved.xp;dailyCap=saved.cap;remainingDailyXp=saved.remaining;
      const achievement=arcadeAchievement({correct:scoreValue,wrong:wrongCount,combo:bestStreak,previousBest:snapshot.previousBest,savedScore:confirmedScore,confirmedBest:bestScore,xpEarned,confirmed:confirmedScore!==null});const isNewBest=achievement.record;
      if(isNewBest){audio.stop();audio.play('record');}newBestBadge.hidden=!isNewBest;resultHero.dataset.record=String(isNewBest);bestCard.value.textContent=arcadeLabel(bestScore);xpCardResult.value.textContent=achievement.xp===null?'—':'+'+achievement.xp;dailyCard.value.textContent=dailyXp===null?'—':dailyXp+'/'+dailyCap;bestChip.strong.textContent=arcadeLabel(bestScore);bestText.textContent=arcadeLabel(bestScore);updateXpBar();
      renderAchievement(achievement);resultTitle.tabIndex=-1;resultTitle.focus({preventScroll:true});resultNote.textContent=(remainingDailyXp===0?'Batas XP game hari ini tercapai.':'Hasil tersimpan ke profilmu.')+(savedScore!==snapshot.score?' Skor tercatat mengikuti batas skor sistem.':'');
      resultCaption.textContent=savedScore===snapshot.score?'SCORE · jawaban benar':'SCORE · skor tercatat';animateScore(resultScore,savedScore);if(achievement.xp!==null){xpCardResult.card.dataset.reward=String(achievement.xp>0);animateXp(achievement.xp);}if(dailyXp!==null&&dailyCap>0)dailyFill.style.width=clamp(dailyXp/dailyCap*100,0,100)+'%';
      if(location.hash.endsWith('/arcade'))document.dispatchEvent(new CustomEvent('ubaybian:arcade-refresh',{detail:{profileId:profile.id}}));else window.dispatchEvent(new Event('hashchange'));
    }catch(error){if(stillHere()){resultHero.dataset.save='unknown';resultNote.textContent='Hasil belum dapat dikonfirmasi. Coba konfirmasi ulang sesi ini.';resultNote.classList.add('error');retrySave.hidden=false;}}
    finally{saving=false;if(stillHere()){replay.disabled=!!pending;done.disabled=false;input.disabled=true;submit.disabled=true;}}
  }

  function renderAchievement(m){
    const celebrate=m.correct>0&&(resultHero.dataset.celebrate!=='true'||m.record);resultHero.dataset.kind=m.kind;if(celebrate){resultHero.dataset.celebrate='false';void resultHero.offsetWidth;resultHero.dataset.celebrate='true';}else if(!m.correct)resultHero.dataset.celebrate='false';
    resultTitle.textContent=m.kind==='record'?'New Personal Best!':m.kind==='combo'?'Combo power!':m.kind==='empty'?'Misi selesai':m.kind==='retry'?'Keep trying!':'Good game!';
    resultMessage.textContent=m.kind==='record'?'Kamu berhasil melampaui rekor pribadimu!':m.kind==='combo'?'Jawaban beruntun yang keren. Terus pertahankan fokus!':m.kind==='empty'?'Coba lagi saat kamu siap.':m.kind==='retry'?'Setiap percobaan adalah kesempatan belajar.':'Reactor selesai. Terus asah kemampuanmu!';
    victoryIcon.replaceChildren(controlIcon(m.record?'trophy':m.kind==='combo'?'flame':'star'));newBestBadge.hidden=true;
    achievementNote.hidden=!m.record;achievementNote.textContent=m.record?'+'+m.improvement+' skor dari rekor sebelumnya':'';
    comboCard.card.dataset.hot=String(m.combo>=3);
    attemptLabel.textContent=m.attempts===null?'—':m.attempts+' jawaban';
    correctLabel.textContent=(m.correct??'—')+' benar';wrongLabel.textContent=(m.wrong??'—')+' belum tepat';accuracyLabel.textContent=m.accuracy===null?'Belum ada jawaban':m.accuracy+'% tepat';
    correctFill.style.width=(m.accuracy??0)+'%';wrongFill.style.width=(m.accuracy===null?0:100-m.accuracy)+'%';
  }
  function animateXp(target){
    if(xpFrame!==null)cancelAnimationFrame(xpFrame);xpFrame=null;
    if(!target||window.matchMedia('(prefers-reduced-motion: reduce)').matches){xpCardResult.value.textContent='+'+target;return;}
    const start=performance.now();function frame(){if(closed||result.hidden){xpFrame=null;return;}const p=clamp((performance.now()-start)/550,0,1);xpCardResult.value.textContent='+'+Math.round(target*(1-Math.pow(1-p,3)));xpFrame=p<1?requestAnimationFrame(frame):null;}xpFrame=requestAnimationFrame(frame);
  }
  function animateScore(node,target){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){node.textContent=String(target);return;}
    const start=performance.now();const duration=430;function frame(){const progress=clamp((performance.now()-start)/duration,0,1);node.textContent=String(Math.round(target*(1-Math.pow(1-progress,3))));if(!closed&&progress<1)scoreFrame=requestAnimationFrame(frame);else scoreFrame=null;}scoreFrame=requestAnimationFrame(frame);
  }

  function close(force=false){
    if(closed)return;if((playing||saving||starting||pending)&&!force){if(!confirm(pending?'Hasil misi belum terkonfirmasi. Keluar akan menutup kesempatan konfirmasi ulang di layar ini. Tetap keluar?':'Speed Math masih berjalan. Yakin mau keluar?'))return;}
    closed=true;playing=false;starting=false;requestController?.abort();audio.dispose();if(countdownTimer!==null)clearTimeout(countdownTimer);if(timerId)clearInterval(timerId);if(flashTimer)clearTimeout(flashTimer);if(pulseTimer)clearTimeout(pulseTimer);if(scoreFrame!==null)cancelAnimationFrame(scoreFrame);if(xpFrame!==null)cancelAnimationFrame(xpFrame);document.removeEventListener('keydown',onKey);window.removeEventListener('hashchange',onRoute);window.removeEventListener('storage',onRoute);document.removeEventListener('visibilitychange',onVisibility);if(overlay.open)overlay.close();overlay.remove();document.body.style.overflow=previousBodyOverflow;if(activeReactor?.close===close)activeReactor=null;if(location.hash===route&&opener?.isConnected)opener.focus({preventScroll:true});if(location.hash===route&&route.endsWith('/arcade'))document.dispatchEvent(new CustomEvent('ubaybian:arcade-closed',{detail:{profileId:profile.id}}));
  }
}

function isBrainGamesTile(target){
  const tile=target.closest?.('.side-tile');if(!tile)return null;const label=tile.querySelector('.side-tile-text')?.textContent?.trim().toLowerCase();return label==='brain games'?tile:null;
}

document.addEventListener('click',(event)=>{
  const tile=isBrainGamesTile(event.target);if(!tile)return;
  const profile=profileFromHash();if(!profile)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();openMathReactor(profile);
},true);

document.addEventListener('keydown',(event)=>{
  if(event.repeat||!['Enter',' '].includes(event.key))return;const tile=isBrainGamesTile(event.target);if(!tile)return;
  const profile=profileFromHash();if(!profile)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();openMathReactor(profile);
},true);
