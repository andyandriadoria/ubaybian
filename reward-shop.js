/* Signature Reward Shop — presentation only; server owns balances and approvals. */
import {controlIcon} from './signature-ui.js?v=0.11.4';
import {hasParentAccess} from './parent-access.js?v=0.19.1';
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const fmt=n=>new Intl.NumberFormat('id-ID').format(n);
const amount=v=>((typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isSafeInteger(Number(v))&&Number(v)>=0)?Number(v):null;
export function rewardModel(shop){
 const balance=amount(shop?.balance),available=amount(shop?.available),reserved=amount(shop?.reserved);
 const valid=balance!==null&&available!==null&&reserved!==null&&available===Math.max(0,balance-reserved);
 const rewards=(Array.isArray(shop?.rewards)?shop.rewards:[]).filter(r=>r?.id!=null&&typeof r.name==='string'&&amount(r.cost)!==null).map(r=>({...r,cost:amount(r.cost),affordable:valid&&available>=amount(r.cost)}));
 return {valid,balance,available,reserved,rewards,requests:Array.isArray(shop?.requests)?shop.requests:[]};
}
const statusNames={pending:'Menunggu persetujuan',approved:'Disetujui',rejected:'Ditolak'};
const rewardIcon=r=>/buku|book/i.test(r.name)?'book':/mainan|toy/i.test(r.name)?'robot':'gift';
function icon(name,cls){const n=el('span',cls);n.append(controlIcon(name));return n;}
function btn(label,cls,fn){const n=el('button',cls,label);n.type='button';n.addEventListener('click',fn);return n;}
let active=null;
export function openSignatureRewardShop(profile,{call,onChange}){
 if(!profile||active||document.querySelector('dialog[open],.ub-modal-overlay,.parent-pin-dialog-overlay'))return;
 const route=location.hash,owner=()=>{try{return localStorage.getItem('ubaybian:family-session:v1')||'';}catch{return '';}},token=owner(),opener=document.activeElement;
 let closed=false,busy=false,serial=0,model=null,needsRefresh=false,readController=null;
 const overlay=el('div','srw-overlay'),box=el('section','srw-dialog');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','srw-title');box.dataset.profile=profile.id;
 const header=el('header','srw-header'),heading=el('div','srw-heading'),title=el('h2','','Reward Shop');title.id='srw-title';heading.append(el('p','srw-kicker','YOUR REWARDS'),title,el('p','srw-subtitle','Hadiah untuk usaha belajarmu, '+profile.name+'.'));
 const close=btn('','srw-close',()=>dismiss());close.setAttribute('aria-label','Tutup Reward Shop');close.append(controlIcon('close'));header.append(icon('gift','srw-header-icon'),heading,close);
 const body=el('div','srw-body'),content=el('div','srw-content'),message=el('p','srw-message');message.setAttribute('role','status');message.setAttribute('aria-live','polite');body.append(content,message);box.append(header,body);overlay.append(box);
 const shell=document.querySelector('.shell'),wasInert=shell?.inert;if(shell)shell.inert=true;
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const here=()=>!closed&&overlay.isConnected&&location.hash===route&&owner()===token;
 function dismiss(force=false){if(closed||(!force&&busy&&!readController))return;closed=true;serial++;readController?.abort();document.querySelector('.signature-parent-dialog .parent-pin-cancel')?.click();active=null;document.removeEventListener('keydown',key);window.removeEventListener('hashchange',routeChange);overlay.remove();if(shell)shell.inert=wasInert;document.body.style.overflow=oldOverflow;if(opener?.isConnected&&location.hash===route)opener.focus({preventScroll:true});}
 function routeChange(){if(!here())dismiss(true);}
 function key(e){if(document.querySelector('.parent-pin-dialog-overlay'))return;if(e.key==='Escape'){e.preventDefault();dismiss();}if(e.key==='Tab'){const nodes=[...overlay.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled)')].filter(n=>n.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&(document.activeElement===first||!overlay.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!overlay.contains(document.activeElement))){e.preventDefault();first.focus();}}}
 document.addEventListener('keydown',key);window.addEventListener('hashchange',routeChange);overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss();});document.body.append(overlay);active=overlay;close.focus({preventScroll:true});
 function lock(value){busy=value;close.disabled=value;overlay.setAttribute('aria-busy',String(value));overlay.querySelectorAll('[data-rw-action]').forEach(b=>b.disabled=value||needsRefresh||b.dataset.allowed!=='true');}
 function action(label,cls,allowed,fn){const b=btn(label,cls,fn);b.dataset.rwAction='1';b.dataset.allowed=String(allowed);b.disabled=busy||needsRefresh||!allowed;return b;}
 function state(heading,detail){const n=el('div','srw-state');n.append(icon('gift','srw-state-icon'),el('h3','',heading),el('p','',detail));return n;}
 function failure(copy){content.replaceChildren(state('Reward Shop belum tersedia',copy),btn('Coba lagi','srw-secondary',load));}
 async function load(){if(!here()||busy)return;const seq=++serial;needsRefresh=false;message.textContent='';content.replaceChildren(state('Menyiapkan hadiah…','Memuat saldo coins dan pilihan hadiah.'));lock(true);const controller=new AbortController();readController=controller;close.disabled=false;const timer=setTimeout(()=>controller.abort(),12000);try{const data=await call('/v1/rewards/'+encodeURIComponent(profile.id),{cache:'no-store',signal:controller.signal});if(!here()||seq!==serial)return;model=rewardModel(data);if(!model.valid)failure('Saldo belum dapat dikonfirmasi.');else render();}catch(e){if(here()&&seq===serial)failure('Periksa koneksi lalu coba lagi.');}finally{clearTimeout(timer);if(readController===controller)readController=null;if(here()&&seq===serial)lock(false);}}
 function render(){
  const m=model;content.replaceChildren();const wallet=el('section','srw-wallet'),balance=el('div','srw-wallet-balance'),total=el('div','srw-wallet-total');total.append(icon('coin','srw-coin'),el('strong','',fmt(m.available)),el('span','','coins'));balance.append(el('span','srw-wallet-label','COINS TERSEDIA'),total,el('p','','Kumpulkan coins, pilih hadiah favoritmu.'));
  const summary=el('div','srw-wallet-summary');for(const [label,value] of [['Total saldo',m.balance],['Menunggu persetujuan',m.reserved]]){const row=el('div','srw-wallet-row');row.append(el('span','',label),el('strong','',fmt(value)+' coins'));summary.append(row);}wallet.append(balance,summary);content.append(wallet);
  const section=el('section','srw-catalog'),head=el('div','srw-section-head');head.append(el('h3','','Pilihan hadiah'),el('p','','Tukar coins dengan hadiah pilihanmu.'));section.append(head);
  const list=el('div','srw-rewards');for(const r of m.rewards){const card=el('article','srw-card');card.dataset.kind=rewardIcon(r);const art=icon(rewardIcon(r),'srw-reward-art'),copy=el('div','srw-card-copy');copy.append(el('h4','',r.name),el('p','',r.desc||''));const cost=el('div','srw-cost');cost.append(controlIcon('coin'),el('strong','',fmt(r.cost)+' coins'));const button=action(r.affordable?'Minta Tukar':'Coins belum cukup','srw-redeem',r.affordable,()=>mutate('/requests',{rewardId:r.id},false));card.append(art,copy,cost,button);list.append(card);}
  if(!m.rewards.length)list.append(state('Belum ada pilihan hadiah','Hadiah akan muncul ketika sudah tersedia.'));section.append(list);content.append(section);
  const parent=el('section','reward-parent-panel srw-parent parent-access-locked'),ph=el('div','srw-parent-head'),pc=el('div','');pc.append(el('h3','','Persetujuan orang tua'),el('p','','Coins baru dipotong setelah permintaan disetujui dan hadiah siap diberikan.'));ph.append(icon('info','srw-parent-icon'),pc);parent.append(ph);
  const history=el('div','ub-request-list srw-history');if(!m.requests.length)history.append(el('p','srw-empty','Belum ada permintaan penukaran.'));
  for(const item of m.requests){if(!item||typeof item.rewardName!=='string')continue;const row=el('div','srw-request'),copy=el('div','srw-request-copy');copy.append(el('strong','',item.rewardName),el('span','',amount(item.cost)===null?'—':fmt(amount(item.cost))+' coins'));const badge=el('span','srw-request-status',statusNames[item.status]||'Status belum diketahui');badge.dataset.status=item.status;row.append(copy,badge);if(item.status==='pending'&&item.id!=null){const controls=el('div','ub-parent-actions');controls.append(action('Setujui','srw-approve',true,()=>resolve(item.id,'approved')),action('Tolak','srw-reject',true,()=>resolve(item.id,'rejected')));row.append(controls);}history.append(row);}
  parent.append(history);content.append(parent);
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
