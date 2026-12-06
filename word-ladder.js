// Signature Word Ladder preview — local gameplay only, no reward writes.
import {createWordEngine} from './word-engine.js';
import {createPuzzleService} from './word-puzzles.js';
import {getSessionToken} from './api.js?v=0.20.3';
import {createArcadeSound} from './brain-games-audio.js?v=0.20.3';
const el=(tag,cls='',value)=>{const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;};
const btn=(label,cls,fn)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
const tiers=['auto','easy','medium','hard'];
let active=null;
let seedPromise=null;
function loadSeed(){
 if(!seedPromise)seedPromise=fetch(new URL('./data/word-ladder/editorial-seed.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Dictionary unavailable');return r.json();}).then(data=>{if(!Array.isArray(data.records)||!data.records.length)throw Error('Invalid dictionary');return data.records;}).catch(e=>{seedPromise=null;throw e;});
 return seedPromise;
}
export function openWordLadder(profile,opener){
 if(active||document.querySelector('dialog[open]')||!['bian','ubay'].includes(profile?.id))return;
 const owner=getSessionToken(),route=location.hash,overflow=document.body.style.overflow,audio=createArcadeSound();
 const accountId='family:'+String(globalThis.UBAYBIAN_FAMILY_USERNAME||'keluarga').trim().toLowerCase();
 let closed=false,busy=false,phase='ready',engine=null,service=null,session=null,puzzle=null,selected=-1,draft='',hinted=false;
 const here=()=>!closed&&route===location.hash&&owner===getSessionToken();
 const d=el('dialog','wl-dialog');d.dataset.profile=profile.id;d.setAttribute('aria-labelledby','wl-title');
 const shell=el('section','wl-shell'),head=el('header','wl-head'),brand=el('div','wl-brand'),mark=el('div','wl-mark','W');
 mark.setAttribute('aria-hidden','true');
 const name=el('div');const title=el('h2','','Word Ladder');title.id='wl-title';name.append(el('p','wl-kicker','UBAYBIAN ARCADE / WORD LAB'),title);
 brand.append(mark,name);
 const tools=el('div','wl-tools'),sound=btn('Sound','wl-tool',()=>{audio.set({enabled:!audio.preferences.enabled});audio.unlock();syncSound();if(audio.preferences.enabled)audio.play('tap');});
 function syncSound(){sound.textContent=audio.preferences.enabled?'Sound on':'Sound off';sound.setAttribute('aria-pressed',String(audio.preferences.enabled));sound.disabled=!audio.supported;}
 syncSound();const exit=btn('×','wl-close',()=>close());exit.setAttribute('aria-label','Close Word Ladder');
 tools.append(el('span','wl-profile',profile.name+' · Grade '+profile.grade),sound,exit);head.append(brand,tools);
 const ready=el('section','wl-ready'),intro=el('div','wl-intro'),art=el('div','wl-art');art.setAttribute('aria-hidden','true');
 for(const [i,w] of ['CAT','COT','DOT','DOG'].entries()){const row=el('div','wl-art-row');for(const [j,l] of [...w].entries()){const tile=el('span','',l);if(i&&l!==['CAT','COT','DOT','DOG'][i-1][j])tile.dataset.changed='true';row.append(tile);}art.append(row);}
 const copy=el('div','wl-ready-copy');copy.append(el('p','wl-kicker','ONE LETTER. ONE STEP.'),el('h3','','Connect the words.'),el('p','wl-muted','Change one letter at a time to reach your target. Every step must make a real word.'));
 const difficulty=el('div','wl-tiers');difficulty.setAttribute('role','group');difficulty.setAttribute('aria-label','Difficulty');let tier='auto';const tierButtons=[];
 for(const t of tiers){const b=btn(t==='auto'?'Mix':t[0].toUpperCase()+t.slice(1),'wl-tier',()=>{if(busy)return;tier=t;for(const [i,k] of tierButtons.entries())k.setAttribute('aria-pressed',String(tiers[i]===tier));});b.setAttribute('aria-pressed',String(t==='auto'));tierButtons.push(b);difficulty.append(b);}
 const start=btn('Start puzzle','wl-primary',()=>begin());const readyStatus=el('p','wl-status','');readyStatus.setAttribute('role','status');
 copy.append(el('p','wl-label','CHOOSE YOUR CHALLENGE'),difficulty,start,readyStatus,el('p','wl-preview-note','Signature preview · provisional dictionary · no XP or coins'));intro.append(art,copy);ready.append(intro);
 const play=el('section','wl-play');play.hidden=true;
 const mission=el('div','wl-mission'),from=el('div','wl-endpoint'),to=el('div','wl-endpoint wl-target'),startWord=el('strong'),targetWord=el('strong');from.append(el('span','wl-label','START'),startWord);to.append(el('span','wl-label','TARGET'),targetWord);
 const arrow=el('span','wl-arrow','→');arrow.setAttribute('aria-hidden','true');const metrics=el('div','wl-metrics'),moves=el('strong'),optimal=el('strong'),level=el('span','wl-level');const a=el('div'),b=el('div');a.append(el('span','wl-label','MOVES'),moves);b.append(el('span','wl-label','BEST PATH'),optimal);metrics.append(a,b,level);mission.append(from,arrow,to,metrics);
 const board=el('div','wl-board'),historyPanel=el('section','wl-history-panel'),historyHead=el('div','wl-section-head');historyHead.append(el('h3','','Your ladder'),el('span','wl-muted','One step at a time'));const history=el('div','wl-history');history.setAttribute('aria-label','Accepted ladder steps');history.tabIndex=0;historyPanel.append(historyHead,history);
 const edit=el('section','wl-editor'),editHead=el('div','wl-section-head'),step=el('h3','','Next step');editHead.append(step,el('span','wl-muted','Change one letter'));const tiles=el('div','wl-tiles');tiles.setAttribute('role','group');tiles.setAttribute('aria-label','Editable word');
 const feedback=el('p','wl-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 const keyboard=el('div','wl-keyboard');keyboard.setAttribute('role','group');keyboard.setAttribute('aria-label','On-screen keyboard');const keys=[];
 for(const line of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']){const row=el('div','wl-key-row');for(const l of line){const key=btn(l,'wl-key',()=>replace(l));key.setAttribute('aria-label','Type '+l);row.append(key);keys.push(key);}keyboard.append(row);}
 const actions=el('div','wl-actions'),undo=btn('Undo','wl-secondary',()=>undoMove()),clear=btn('Clear','wl-secondary',()=>clearDraft()),check=btn('Check word','wl-primary',()=>submit()),hint=btn('Hint','wl-secondary',()=>showHint());actions.append(undo,clear,hint,check);
 edit.append(editHead,tiles,feedback,keyboard,actions);board.append(historyPanel,edit);play.append(mission,board);
 const result=el('section','wl-result');result.hidden=true;const resultArt=el('img','wl-result-art');resultArt.alt='';resultArt.src=profile.id==='bian'?'assets/companion-bian-celebrate.svg':'assets/companion-ubay-celebrate.svg';const resultTitle=el('h3'),resultCopy=el('p','wl-muted'),resultPath=el('div','wl-result-path'),resultActions=el('div','wl-result-actions');resultActions.append(btn('New puzzle','wl-primary',()=>{phase='ready';session=null;show('ready');start.focus();}),btn('Back to Arcade','wl-secondary',()=>close()));result.append(resultArt,el('p','wl-kicker','LADDER COMPLETE'),resultTitle,resultCopy,resultPath,resultActions,el('p','wl-preview-note','Preview play · no rewards recorded'));
 shell.append(head,ready,play,result);d.append(shell);document.body.append(d);active={close};document.body.style.overflow='hidden';
 function show(which){ready.hidden=which!=='ready';play.hidden=which!=='play';result.hidden=which!=='result';d.dataset.phase=which;}
 function say(message,state='neutral'){feedback.textContent=message;feedback.dataset.state=state;}
 function current(){return session?.path.at(-1)||'';}
 function syncEditor(focus=false){
  const w=current();const buttons=[...tiles.children];
  if(buttons.length!==w.length){tiles.replaceChildren();for(let i=0;i<w.length;i++){const t=btn('','wl-letter',()=>select(i));tiles.append(t);}}
  [...tiles.children].forEach((t,i)=>{const letter=i===selected&&draft?draft:w[i];t.textContent=letter;t.setAttribute('aria-label','Letter '+(i+1)+': '+letter);t.setAttribute('aria-pressed',String(i===selected));t.dataset.changed=String(i===selected&&!!draft);});
  keys.forEach(k=>k.disabled=selected<0);check.disabled=selected<0||!draft||draft===w[selected];clear.disabled=selected<0||!draft;undo.disabled=session.path.length<2;hint.disabled=false;
  if(focus&&selected>=0)tiles.children[selected]?.focus({preventScroll:true});
 }
 function renderBoard(){
  const nearBottom=true;history.replaceChildren();
  session.path.forEach((word,i)=>{const row=el('div','wl-history-row');row.append(el('span','wl-step-label',i===0?'Start':String(i).padStart(2,'0')));const letters=el('div','wl-past-letters');[...word].forEach((l,j)=>{const t=el('span','wl-past-letter',l);if(i&&l!==session.path[i-1][j])t.dataset.changed='true';letters.append(t);});row.append(letters,el('span','wl-tick','✓'));history.append(row);});
  if(nearBottom)history.scrollTop=history.scrollHeight;
  moves.textContent=String(session.path.length-1);optimal.textContent=profile.id==='bian'&&puzzle.difficulty!=='hard'?'—':String(puzzle.optimalMoves);level.textContent=puzzle.difficulty;step.textContent='Step '+session.path.length;syncEditor();
 }
 function select(i){if(phase!=='play'||!here())return;if(selected!==i){selected=i;draft='';say('Choose a new letter.');}syncEditor();}
 function replace(l){if(phase!=='play'||selected<0||!here()||!/^[A-Z]$/.test(l))return;draft=l===current()[selected]?'':l;audio.unlock();audio.play('tap');say(draft?'Check your new word.':'Choose a different letter.');syncEditor(true);}
 function clearDraft(){if(phase!=='play')return;draft='';say('Choose a new letter.');syncEditor(true);}
 function submit(){
  if(phase!=='play'||!here()||selected<0||!draft)return;
  const r=engine.move(session,selected,draft);
  if(!r.ok){say(r.reason==='already-used'?'You already used that word. Try another.':r.reason==='not-in-approved-dictionary'?'Not in our word list. Try another letter.':'Change one letter to continue.','wrong');audio.play('wrong');syncEditor(true);return;}
  session=r.session;selected=-1;draft='';audio.play('correct');
  if(session.complete){finish();return;}
  renderBoard();say('Great! '+r.word.word+' is accepted. Pick a letter for the next step.','correct');tiles.children[0]?.focus({preventScroll:true});
 }
 function undoMove(){if(phase!=='play'||!here())return;session=engine.undo(session);selected=-1;draft='';renderBoard();say('Try a different path.');tiles.children[0]?.focus({preventScroll:true});}
 function showHint(){if(phase!=='play'||!here())return;const h=engine.hint(session);hinted=true;if(!h||h.action==='undo'){say('Try Undo to find another path.');return;}selected=h.index;draft='';say(profile.id==='bian'?'Try changing '+current()[h.index]+' to '+h.letter+'.':'Try changing letter '+(h.index+1)+'.');syncEditor(true);}
 function finish(){
  phase='done';show('result');const perfect=session.path.length-1===puzzle.optimalMoves;
  resultTitle.textContent=perfect?'Perfect ladder!':'Ladder complete!';
  resultCopy.textContent='You reached '+puzzle.target+' in '+(session.path.length-1)+' moves.'+(hinted?' You explored with a little help.':'');
  resultPath.replaceChildren(...session.path.map(w=>el('span','',w)));audio.play('complete');resultActions.querySelector('button')?.focus({preventScroll:true});
 }
 async function begin(){
  if(busy||!here()||phase!=='ready')return;busy=true;start.disabled=true;tierButtons.forEach(b=>b.disabled=true);readyStatus.textContent='Preparing your puzzle…';audio.unlock();
  try{
   const records=await loadSeed();if(!here())return;
   if(!engine){engine=createWordEngine(records,profile.id);service=createPuzzleService({records,profile:profile.id,accountId,storage:localStorage,engine});}
   // Let the preparing state paint before building the first local pool.
   await new Promise(resolve=>setTimeout(resolve,30));if(!here())return;
   const r=await service.nextPuzzle({difficulty:tier});if(!here())return;
   if(r.status!=='ok'){readyStatus.textContent=r.status==='exhausted'?'No fresh puzzles in this selection. Try Mix or another difficulty.':r.status==='history-unavailable'?'Puzzle history is unavailable. Check browser storage and try again.':'Puzzle data is not ready. Try again.';return;}
   puzzle=r.puzzle;session=r.session;selected=-1;draft='';hinted=false;phase='play';startWord.textContent=puzzle.start;targetWord.textContent=puzzle.target;show('play');renderBoard();say('Pick one letter to change.');audio.play('activation');tiles.children[0]?.focus({preventScroll:true});
  }catch{if(here())readyStatus.textContent='Could not prepare a puzzle. Please try again.';}finally{busy=false;if(here()){start.disabled=false;tierButtons.forEach(b=>b.disabled=false);}}
 }
 function keydown(e){
  if(phase!=='play'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat)return;
  if(/^[a-z]$/i.test(e.key)&&selected>=0){e.preventDefault();replace(e.key.toUpperCase());}
  else if(e.key==='Backspace'&&selected>=0){e.preventDefault();clearDraft();}
  else if(e.key==='Enter'&&draft&&tiles.contains(e.target)){e.preventDefault();submit();}
  else if(['ArrowLeft','ArrowRight'].includes(e.key)&&tiles.contains(e.target)){e.preventDefault();const i=[...tiles.children].indexOf(e.target);select((i+(e.key==='ArrowRight'?1:-1)+current().length)%current().length);syncEditor(true);}
 }
 function routeChange(){if(!here())close(true);}
 function close(force=false){if(closed)return;if(!force&&(busy||phase==='play')&&!confirm('Leave this puzzle? A new puzzle will be shown next time.'))return;closed=true;audio.dispose();window.removeEventListener('hashchange',routeChange);window.removeEventListener('storage',routeChange);if(d.open)d.close();d.remove();document.body.style.overflow=overflow;active=null;if(location.hash===route&&opener?.isConnected)opener.focus({preventScroll:true});if(location.hash===route)document.dispatchEvent(new CustomEvent('ubaybian:arcade-closed',{detail:{profileId:profile.id}}));}
 d.addEventListener('keydown',keydown);d.addEventListener('cancel',e=>{e.preventDefault();close();});window.addEventListener('hashchange',routeChange);window.addEventListener('storage',routeChange);
 try{d.showModal();start.focus({preventScroll:true});}catch{close(true);}
}
