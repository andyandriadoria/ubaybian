/* Signature Reward Shop — presentation only; server owns balances and approvals. */
import {controlIcon} from './signature-ui.js?v=0.11.4';
import {hasParentAccess} from './parent-access.js?v=0.19.1.2';
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const fmt=n=>new Intl.NumberFormat('id-ID').format(n);
const amount=v=>((typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isSafeInteger(Number(v))&&Number(v)>=0)?Number(v):null;
export function rewardModel(shop){
 const balance=amount(shop?.balance),available=amount(shop?.available),reserved=amount(shop?.reserved);
 const valid=balance!==null&&available!==null&&reserved!==null&&available===Math.max(0,balance-reserved);
 const rewards=(Array.isArray(shop?.rewards)?shop.rewards:[]).filter(r=>r?.id!=null&&typeof r.name==='string'&&amount(r.cost)!==null).map(r=>({...r,cost:amount(r.cost),affordable:valid&&available>=amount(r.cost),shortfall:valid?Math.max(0,amount(r.cost)-available):null}));
 return {valid,balance,available,reserved,rewards,requests:Array.isArray(shop?.requests)?shop.requests:[]};
}
const statusNames={pending:'Menunggu persetujuan',approved:'Disetujui',rejected:'Ditolak'};
const rewardArt={
 snack:'<ellipse cx="32" cy="55" rx="24" ry="4" fill="#835a16" opacity=".12"/><path d="m10 8 34 1-3 40H10L6 12z" fill="#f1bc64" stroke="#bb7b2e" stroke-width="1.3"/><path d="M9 12h33M11 46h29" stroke="#fff0c9" stroke-width="2"/><path d="M11 21h30v18H11z" fill="#fff3d9"/><circle cx="27" cy="30" r="9" fill="#d39a5a" stroke="#ad733b"/><g fill="#87532d"><circle cx="23" cy="26" r="1.8"/><circle cx="30" cy="27" r="1.6"/><circle cx="26" cy="34" r="1.8"/></g><circle cx="47" cy="44" r="12" fill="#e0aa70" stroke="#a96f37" stroke-width="1.3"/><g fill="#9a6035"><circle cx="43" cy="39" r="2"/><circle cx="51" cy="42" r="2"/><circle cx="46" cy="49" r="2"/></g>',
 book:'<ellipse cx="32" cy="55" rx="25" ry="4" fill="#326c9a" opacity=".12"/><path d="M11 13h38l7 8v30H16L7 44V17z" fill="#416e9d"/><path d="M10 11h39l5 6v32H15L8 43z" fill="#8db3db" stroke="#416e9d" stroke-width="1.3"/><path d="M16 17q8-4 16 1 8-5 16-1v25q-8-3-16 2-8-5-16-2z" fill="#fffaf0" stroke="#789fc1" stroke-width="1.3"/><path d="M32 18v26M20 23l8 1m-8 6 8 1m8-7 8-1m-8 8 8-1" stroke="#789fc1" stroke-width="1.5" stroke-linecap="round"/><path d="M39 17v12l3-2 3 2V16" fill="#e4ab50"/>',
 toy:'<ellipse cx="32" cy="56" rx="22" ry="4" fill="#7055a0" opacity=".12"/><path d="M32 14V5" stroke="#695091" stroke-width="2.5"/><circle cx="32" cy="5" r="3" fill="#e5b45b"/><rect x="11" y="14" width="42" height="29" rx="10" fill="#a68acb" stroke="#7055a0" stroke-width="1.4"/><rect x="16" y="19" width="32" height="18" rx="7" fill="#263c57"/><rect x="8" y="23" width="5" height="12" rx="2" fill="#7960ad"/><rect x="51" y="23" width="5" height="12" rx="2" fill="#7960ad"/><circle cx="25" cy="27" r="3" fill="#c2efee"/><circle cx="39" cy="27" r="3" fill="#c2efee"/><path d="M28 33q4 3 8 0" fill="none" stroke="#c2efee" stroke-width="1.7" stroke-linecap="round"/><rect x="23" y="43" width="18" height="8" rx="3" fill="#8067b3"/><path d="M19 51h10v4H17zm16 0h10l2 4H35z" fill="#5c4987"/><circle cx="32" cy="47" r="3" fill="#f6ca65"/>'
};
function illustration(reward){const kind=String(reward.id),n=el('span','srw-reward-art');if(!Object.hasOwn(rewardArt,kind)){n.append(controlIcon('gift'));return n;}const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.innerHTML=rewardArt[kind];n.append(svg);return n;}
function icon(name,cls){const n=el('span',cls);n.append(controlIcon(name));return n;}
function btn(label,cls,fn){const n=el('button',cls,label);n.type='button';n.addEventListener('click',fn);return n;}
let active=null;
export function openSignatureRewardShop(profile,{call,onChange}){
 if(!profile||active||document.querySelector('dialog[open],.ub-modal-overlay,.parent-pin-dialog-overlay'))return;
 const route=location.hash,owner=()=>{try{return localStorage.getItem('ubaybian:family-session:v1')||'';}catch{return '';}},token=owner(),opener=document.activeElement;
 let closed=false,busy=false,serial=0,model=null,needsRefresh=false,readController=null,historyOpen=false;
 const overlay=el('div','srw-overlay'),box=el('section','srw-dialog');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','srw-title');box.dataset.profile=profile.id;
 const header=el('header','srw-header'),heading=el('div','srw-heading'),title=el('h2','','Reward Shop');title.id='srw-title';heading.append(el('p','srw-kicker','YOUR REWARDS'),title,el('p','srw-subtitle','Hadiah untuk usaha belajarmu, '+profile.name+'.'));
 const close=btn('','srw-close',()=>dismiss());close.setAttribute('aria-label','Tutup Reward Shop');close.append(controlIcon('close'));header.append(icon('gift','srw-header-icon'),heading,close);
 const walletSlot=el('div','srw-wallet-slot'),body=el('div','srw-body'),content=el('div','srw-content'),message=el('p','srw-message');message.setAttribute('role','status');message.setAttribute('aria-live','polite');body.append(content,message);box.append(header,walletSlot,body);overlay.append(box);
 const shell=document.querySelector('.shell'),wasInert=shell?.inert;if(shell)shell.inert=true;
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const here=()=>!closed&&overlay.isConnected&&location.hash===route&&owner()===token;
 function dismiss(force=false){if(closed||(!force&&busy&&!readController))return;closed=true;serial++;readController?.abort();document.querySelector('.signature-parent-dialog .parent-pin-cancel')?.click();active=null;document.removeEventListener('keydown',key);window.removeEventListener('hashchange',routeChange);overlay.remove();if(shell)shell.inert=wasInert;document.body.style.overflow=oldOverflow;if(opener?.isConnected&&location.hash===route)opener.focus({preventScroll:true});}
 function routeChange(){if(!here())dismiss(true);}
 function key(e){if(document.querySelector('.parent-pin-dialog-overlay'))return;if(e.key==='Escape'){e.preventDefault();dismiss();}if(e.key==='Tab'){const nodes=[...overlay.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),summary')].filter(n=>n.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&(document.activeElement===first||!overlay.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!overlay.contains(document.activeElement))){e.preventDefault();first.focus();}}}
 document.addEventListener('keydown',key);window.addEventListener('hashchange',routeChange);overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss();});document.body.append(overlay);active=overlay;close.focus({preventScroll:true});
 function lock(value){busy=value;close.disabled=value;overlay.setAttribute('aria-busy',String(value));overlay.querySelectorAll('[data-rw-action]').forEach(b=>b.disabled=value||needsRefresh||b.dataset.allowed!=='true');}
 function action(label,cls,allowed,fn){const b=btn(label,cls,fn);b.dataset.rwAction='1';b.dataset.allowed=String(allowed);b.disabled=busy||needsRefresh||!allowed;return b;}
 function state(heading,detail){const n=el('div','srw-state');n.append(icon('gift','srw-state-icon'),el('h3','',heading),el('p','',detail));return n;}
 function failure(copy){walletSlot.replaceChildren();content.replaceChildren(state('Reward Shop belum tersedia',copy),btn('Coba lagi','srw-secondary',load));}
 async function load(){if(!here()||busy)return;const seq=++serial;needsRefresh=false;message.textContent='';walletSlot.replaceChildren();content.replaceChildren(state('Menyiapkan hadiah…','Memuat saldo coins dan pilihan hadiah.'));lock(true);const controller=new AbortController();readController=controller;close.disabled=false;const timer=setTimeout(()=>controller.abort(),12000);try{const data=await call('/v1/rewards/'+encodeURIComponent(profile.id),{cache:'no-store',signal:controller.signal});if(!here()||seq!==serial)return;model=rewardModel(data);if(!model.valid)failure('Saldo belum dapat dikonfirmasi.');else render();}catch(e){if(here()&&seq===serial)failure('Periksa koneksi lalu coba lagi.');}finally{clearTimeout(timer);if(readController===controller)readController=null;if(here()&&seq===serial)lock(false);}}
 function render(){
  const m=model;content.replaceChildren();const wallet=el('section','srw-wallet'),balance=el('div','srw-wallet-balance'),total=el('div','srw-wallet-total');total.append(icon('coin','srw-coin'),el('strong','',fmt(m.available)),el('span','','coins'));balance.append(el('span','srw-wallet-label','COINS TERSEDIA'),total);
  const summary=el('div','srw-wallet-summary');for(const [label,value] of [['Total saldo',m.balance],['Menunggu persetujuan',m.reserved]]){const row=el('div','srw-wallet-row');row.append(el('span','',label),el('strong','',fmt(value)+' coins'));summary.append(row);}wallet.append(balance,summary);walletSlot.replaceChildren(wallet);
  const section=el('section','srw-catalog'),head=el('div','srw-section-head');head.append(el('h3','','Pilihan hadiah'),el('p','','Tukar coins dengan hadiah pilihanmu.'));section.append(head);
  const list=el('div','srw-rewards');
  for(const r of m.rewards){
   const card=el('article','srw-card');card.dataset.kind=String(r.id);
   const top=el('div','srw-card-top'),copy=el('div','srw-card-copy');copy.append(el('h4','',r.name));top.append(illustration(r),copy);
   const desc=el('p','srw-card-desc',r.desc||'');const cost=el('div','srw-cost');cost.append(controlIcon('coin'),el('strong','',fmt(r.cost)+' coins'));
   const button=action(r.affordable?'Minta Tukar':'Kurang '+fmt(r.shortfall)+' coins','srw-redeem',r.affordable,()=>mutate('/requests',{rewardId:r.id},false));card.append(top,desc,cost,button);list.append(card);
  }
  if(!m.rewards.length)list.append(state('Belum ada pilihan hadiah','Hadiah akan muncul ketika sudah tersedia.'));section.append(list);content.append(section);
  const parent=el('section','reward-parent-panel srw-parent parent-access-locked'),ph=el('div','srw-parent-head'),pc=el('div','');pc.append(el('h3','','Permintaan hadiah'),el('p','','Coins dipotong setelah orang tua menyetujui hadiah.'));ph.append(icon('clock','srw-parent-icon'),pc);parent.append(ph);
  const activeList=el('div','ub-request-list srw-active-list'),history=el('div','srw-history'),valid=m.requests.filter(item=>item&&typeof item.rewardName==='string'),pending=valid.filter(item=>item.status==='pending'),past=valid.filter(item=>item.status!=='pending');
  function requestRow(item,active){
   const row=el('div','srw-request'),copy=el('div','srw-request-copy');copy.append(el('strong','',item.rewardName),el('span','',amount(item.cost)===null?'—':fmt(amount(item.cost))+' coins'));
   const badge=el('span','srw-request-status',statusNames[item.status]||'Status belum diketahui');badge.dataset.status=item.status;row.append(copy,badge);
   if(active&&item.id!=null){const controls=el('div','ub-parent-actions');controls.append(action('Setujui','srw-approve',true,()=>resolve(item.id,'approved')),action('Tolak','srw-reject',true,()=>resolve(item.id,'rejected')));row.append(controls);}return row;
  }
  if(!pending.length)activeList.append(el('p','srw-empty','Belum ada permintaan aktif.'));
  for(const item of pending)activeList.append(requestRow(item,true));
  parent.append(activeList);content.append(parent);
  const details=el('details','srw-history-details'),summaryLabel=el('summary','srw-history-summary');summaryLabel.append(icon('review','srw-history-icon'),el('span','','Riwayat penukaran'),el('span','srw-history-count',fmt(past.length)),controlIcon('chevron-down'));details.append(summaryLabel);details.open=historyOpen;
  if(!past.length)history.append(el('p','srw-empty','Belum ada riwayat penukaran.'));
  for(const item of past)history.append(requestRow(item,false));details.append(history);details.addEventListener('toggle',()=>{historyOpen=details.open;});content.append(details);
 }
 function resolve(id,decision){if(!hasParentAccess()){message.textContent='Buka Parent Access dengan PIN terlebih dahulu.';return;}mutate('/requests/'+encodeURIComponent(id)+'/resolve',{decision},true);}
 async function mutate(suffix,payload,approval){
  if(!here()||busy||needsRefresh)return;lock(true);message.textContent='Memproses permintaan…';
  try{const data=await call('/v1/rewards/'+encodeURIComponent(profile.id)+suffix,{method:'POST',body:JSON.stringify(payload)});if(!here())return;model=rewardModel(data?.shop);if(!model.valid){needsRefresh=true;failure('Status terbaru belum dapat dikonfirmasi.');return;}render();message.textContent=approval?'Status penukaran diperbarui.':'Permintaan dikirim. Tunggu persetujuan orang tua.';onChange?.(approval);}
  catch(e){if(!here())return;needsRefresh=true;message.textContent=(e?.message||'Permintaan belum dapat dikonfirmasi.')+' Periksa status sebelum mencoba kembali.';message.append(document.createTextNode(' '),btn('Periksa status','srw-text-button',load));}
  finally{if(here())lock(false);}
 }
 load();
}
