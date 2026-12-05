/* Signature Review — existing quiz engine owns session creation. */
import {subjectIllustration} from './signature-icons.js?v=0.11.4';
import {controlIcon} from './signature-ui.js?v=0.11.4';
export const REVIEW_LIMIT=5;
const count=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
const fmt=n=>new Intl.NumberFormat('id-ID').format(n);
const label=s=>/^(PAI|PAIBP)$/.test(s)?s:s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
export function reviewModel(profile,dashboard){
 const rows=new Map(),subjects=Array.isArray(profile?.subjects)?profile.subjects:[];
 const mismatch=dashboard?.profileId!=null&&dashboard.profileId!==profile?.id;
 if(mismatch)return {items:[],total:0,reported:null,available:false,incomplete:true};
 let invalid=false; const known=new Set(subjects.map(s=>s[0]));
 for(const item of Array.isArray(dashboard?.subjects)?dashboard.subjects:[]){
  const n=count(item?.review);if(!known.has(item?.subjectId))continue;if(n===null){invalid=true;continue;}if(rows.has(item.subjectId)&&rows.get(item.subjectId)!==n)invalid=true;rows.set(item.subjectId,Math.max(rows.get(item.subjectId)??0,n));
 }
 const items=subjects.filter(s=>rows.get(s[0])>0).map(([id,name])=>({id,name:label(name),pending:rows.get(id),limit:Math.min(REVIEW_LIMIT,rows.get(id))}));
 const total=items.reduce((a,b)=>a+b.pending,0),reported=count(dashboard?.stats?.reviewTotal);
 return {items,total,reported,available:Array.isArray(dashboard?.subjects),incomplete:invalid||reported===null||reported!==total};
}
const el=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
let serial=0;
export function openSignatureReview(profile,{load,start}){
 if(!profile||document.querySelector('dialog[open]'))return;
 const route=location.hash,opener=document.activeElement,dialog=el('dialog','signature-review'),id='review-title-'+(++serial);
 dialog.setAttribute('aria-labelledby',id);let busy=false,closed=false,request=0,starting=false;
 const header=el('header','rv-header'),mark=el('span','rv-header-mark');mark.append(controlIcon('review'));
 const copy=el('div','rv-title'),title=el('h2','','Review');title.id=id;copy.append(el('p','rv-kicker','BELAJAR KEMBALI'),title,el('p','rv-subtitle','Yuk, pelajari kembali soal yang belum tepat.'));
 const close=el('button','rv-close');close.type='button';close.setAttribute('aria-label','Tutup Review');close.append(controlIcon('close'));header.append(mark,copy,close);
 const body=el('div','rv-body'),message=el('p','rv-message');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
 const content=el('div','rv-content');body.append(content,message);dialog.append(header,body);
 function dismiss(force=false){if(dialog.open&&(!busy||force))dialog.close();}
 const onRoute=()=>dismiss(true);
 function lock(value){busy=value;close.disabled=value;dialog.querySelectorAll('.rv-subject,.rv-retry').forEach(b=>b.disabled=value);dialog.setAttribute('aria-busy',String(value));}
 close.addEventListener('click',()=>dismiss());dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
 dialog.addEventListener('close',()=>{closed=true;request++;window.removeEventListener('hashchange',onRoute);dialog.remove();if(!starting&&location.hash===route&&opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
 window.addEventListener('hashchange',onRoute);
 function state(icon,heading,note){const node=el('div','rv-state'),art=el('span','rv-state-icon');art.append(controlIcon(icon));node.append(art,el('h3','',heading),el('p','',note));return node;}
 function failure(text){content.replaceChildren(state('info','Review belum tersedia',text));const retry=el('button','rv-retry','Coba lagi');retry.type='button';retry.addEventListener('click',refresh);content.append(retry);}
 async function refresh(){
  const token=++request;message.textContent='';content.replaceChildren(state('clock','Menyiapkan Review','Memuat daftar soal dari perjalanan belajarmu.'));dialog.setAttribute('aria-busy','true');
  try{const dashboard=await load();if(closed||!dialog.open||token!==request||location.hash!==route)return;const m=reviewModel(profile,dashboard);
   if(!m.available){failure('Daftar soal belum berhasil dimuat.');return;}
   if(!m.items.length){if(m.incomplete){failure('Ada soal yang belum dapat ditampilkan. Coba muat kembali.');return;}content.replaceChildren(state('check','Tidak ada soal yang perlu diulang','Bagus! Kamu bisa melanjutkan belajar materi lainnya.'));return;}
   const summary=el('section','rv-summary'),summaryCount=el('div','rv-count');summaryCount.append(el('strong','',fmt(m.total)),el('span','','soal untuk diulang'));const summaryCopy=el('div','rv-summary-copy');summaryCopy.append(el('strong','',m.items.length+' mata pelajaran'),el('p','','Maksimal 5 soal per sesi. Kerjakan dengan teliti.'));summary.append(summaryCount,summaryCopy);
   const heading=el('div','rv-list-heading');heading.append(el('h3','','Pilih pelajaran'),el('span','','Soal yang perlu diulang'));
   const list=el('div','rv-list');for(const item of m.items){const b=el('button','rv-subject');b.type='button';b.dataset.subjectId=item.id;b.setAttribute('aria-label','Review '+item.name+', '+fmt(item.pending)+' soal, mulai hingga '+item.limit+' soal');const art=el('span','rv-subject-art');art.append(subjectIllustration(item.id));const words=el('span','rv-subject-copy');words.append(el('strong','',item.name),el('small','','Mulai hingga '+item.limit+' soal'));const number=el('span','rv-subject-count');number.append(el('strong','',fmt(item.pending)),el('small','','soal'));b.append(art,words,number,controlIcon('chevron','rv-chevron'));b.addEventListener('click',async()=>{if(busy||closed||location.hash!==route)return;lock(true);message.textContent='Menyiapkan sesi Review…';try{const ok=await start({subjectId:item.id,dashboard,button:b,status:message,onReady:()=>{starting=true;dismiss(true);}});if(!ok&&dialog.open){const note=message.textContent;lock(false);await refresh();if(dialog.open)message.textContent=note&&note!=='Menyiapkan sesi Review…'?note:'Sesi belum dapat dimulai. Pilih lagi dari daftar terbaru.';}}catch{if(dialog.open){message.textContent='Sesi belum dapat dimulai. Coba lagi.';lock(false);}}});list.append(b);}
   content.replaceChildren(summary,heading,list);if(m.incomplete)content.append(el('p','rv-footnote','Sebagian soal belum tersedia pada daftar pelajaran ini.'));
  }catch{if(!closed&&dialog.open&&token===request)failure('Coba periksa koneksi dan muat kembali.');}finally{if(!closed&&token===request)dialog.setAttribute('aria-busy','false');}
 }
 document.body.append(dialog);try{dialog.showModal();close.focus({preventScroll:true});refresh();}catch{closed=true;window.removeEventListener('hashchange',onRoute);dialog.remove();}
}
