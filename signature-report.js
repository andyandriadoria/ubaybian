import {controlIcon} from './signature-ui.js?v=0.11.4';
import {subjectIllustration} from './signature-icons.js?v=0.12.1';
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const scoreOf=v=>v===null||v===undefined||String(v).trim()===''?null:Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100?Number(v):null;
export function reportModel(dashboard={}){
 const rows=(Array.isArray(dashboard.report)?dashboard.report:[]).slice(0,10).map(r=>({...r,score:scoreOf(r.score),temporary:r.scoreStatus==='auto'}));
 const finals=rows.filter(r=>!r.temporary&&r.score!==null&&(r.scoreStatus==='final'||!r.scoreStatus));
 const bestRow=finals.reduce((best,r)=>!best||r.score>best.score?r:best,null);
 return {rows,finals,bestRow,average:finals.length?Math.round(finals.reduce((s,r)=>s+r.score,0)/finals.length):null,best:bestRow?.score??null,pending:rows.filter(r=>r.temporary).length,review:scoreOf(dashboard.stats?.reviewTotal)??(Number.isFinite(Number(dashboard.stats?.reviewTotal))&&dashboard.stats?.reviewTotal!=null?Math.max(0,Number(dashboard.stats.reviewTotal)):null)};
}
export function chartRows(model,filter='all'){return (filter==='final'?model.finals:model.rows.filter(r=>r.temporary||model.finals.includes(r))).filter(r=>r.score!==null).slice().reverse();}
const date=(value,time=false)=>{if(value==null||value==='')return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',...(time?{hour:'2-digit',minute:'2-digit'}:{}),timeZone:'Asia/Jakarta'}).format(d);};
const names={'bahasa-indonesia':'Bahasa Indonesia','global-citizenship':'Global Citizenship',math:'Math',science:'Science',english:'English',informatika:'Informatika',pancasila:'Pancasila',pai:'PAI',paibp:'PAIBP'};
const subject=(profile,id)=>names[id]||profile.subjects.find(s=>s[0]===id)?.[1]||id||'Pelajaran';
const kind=r=>r.kind==='assessment'?'Assessment':r.kind==='quick'||r.kind==='quick-practice'||r.kind==='quick_practice'?'Quick Practice':r.kind==='practice'?'Practice':r.kind==='review'?'Review':'Sesi belajar';
function btn(copy,cls,action){const n=el('button',cls,copy);n.type='button';n.addEventListener('click',action);return n;}
function panel(title,cls=''){const n=el('section','sr-panel '+cls);n.append(el('h2','',title));return n;}
function metric(label,value,note,icon,unit,extra){const n=el('div','sr-metric');const mark=el('span','sr-metric-icon');mark.append(controlIcon(icon));const number=el('div','sr-metric-value');number.append(el('strong','sr-number',value===null?'—':String(value)));if(value!==null)number.append(el('span','sr-unit',unit));n.append(mark,el('div','sr-metric-label',label),number);if(extra)n.append(extra);n.append(el('small','',note));return n;}
function guide(icon,title,copy,action){const n=el('div','sr-guide');const mark=el('div','sr-guide-icon');mark.append(controlIcon(icon));const words=el('div','sr-guide-copy');words.append(el('strong','',title),el('p','',copy));if(action)words.append(action);n.append(mark,words);return n;}
export function renderSignatureReport(profile,dashboard){
 const m=reportModel(dashboard);const root=el('section','signature-report');root.setAttribute('aria-label','Perjalanan belajar');
 const hero=el('header','sr-hero'),copy=el('div','sr-hero-copy');
 const heading=el('h1','','Perjalanan belajar ');heading.append(el('span','',profile.name+'!'));
 copy.append(el('p','sr-kicker','PERJALANAN BELAJARKU'),heading,el('p','sr-intro','Setiap latihan membantumu menjadi lebih baik.'),el('p','sr-profile','Grade '+profile.grade+' · '+profile.level));
 const art=el('div','sr-art'),img=el('img');img.src=profile.id==='bian'?'assets/bian-cosmic-scout.svg':'assets/ubay-cosmic-spider-bot.svg';img.alt='';art.append(img);hero.append(copy,art);root.append(hero);
 const nav=el('nav','sr-tabs');nav.setAttribute('aria-label','Bagian rapor');const content=el('div','sr-content');root.append(nav,content);
 const labels=[['overview','Ringkasan'],['history','Riwayat belajar'],['detail','Detail nilai']];let current='overview',filter='all',selected=null;
 const empty=()=>el('p','sr-empty','Belum ada sesi belajar dalam rapor ini. Yuk, mulai latihan!');
 function chart(){
 const p=panel('Perkembangan nilaiku','sr-chart');p.append(el('p','sr-chart-hint','Pilih batang grafik untuk melihat hasil belajarmu.'));
 const filters=el('div','sr-filters'),plot=el('div','sr-plot'),detail=el('div','sr-chart-detail');detail.setAttribute('aria-live','polite');detail.setAttribute('aria-atomic','true');
 const legend=el('div','sr-legend');legend.append(el('span','sr-legend-final','Nilai final'),el('span','sr-legend-temp','Nilai sementara'));
 function showDetail(r){
  detail.replaceChildren();detail.hidden=!r;if(!r)return;
  const row=el('div','sr-chart-detail-row'),mark=el('span','sr-subject-art');mark.append(subjectIllustration(r.subjectId));
  const words=el('div','sr-chart-detail-copy');words.append(el('strong','',subject(profile,r.subjectId)),el('small','',kind(r)+' · '+date(r.completedAt,true)));
  const score=el('div','sr-chart-detail-score'+(r.temporary?' sr-temp-text':'')),value=el('strong','',String(r.score));value.append(el('span','sr-unit',' /100'));score.append(value,el('small','',r.temporary?'Nilai sementara':'Nilai final'));row.append(mark,words,score);
  detail.append(row,el('p','',r.temporary?'Nilai ini belum menjadi nilai akhir Assessment.':r.score>=80?'Kerja bagus! Terus pertahankan semangat belajarmu.':'Terus berlatih agar semakin memahami materi.'));
 }
 function draw(){
  filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===filter)));
  plot.replaceChildren();const list=chartRows(m,filter);if(!list.includes(selected))selected=list.at(-1)??null;
  legend.hidden=!list.length;showDetail(selected);
  if(!list.length){plot.append(el('p','sr-empty',filter==='final'?'Belum ada nilai final.':'Nilai belum tersedia.'));return;}
  const grid=el('div','sr-bars');grid.style.setProperty('--sr-columns',list.length);
  const bars=[];
  for(const r of list){
   const bar=btn('','sr-bar'+(r.temporary?' sr-temporary':''),()=>{selected=r;bars.forEach(([b,entry])=>b.setAttribute('aria-pressed',String(entry===r)));showDetail(r);});
   bar.setAttribute('aria-label',subject(profile,r.subjectId)+', '+kind(r)+', '+date(r.completedAt,true)+', nilai '+r.score+' dari 100, '+(r.temporary?'sementara':'final'));
   bar.setAttribute('aria-pressed',String(r===selected));const track=el('span','sr-bar-track'),fill=el('span','sr-bar-fill');fill.style.height=r.score+'%';fill.append(el('span','sr-bar-value',r.score+(r.temporary?'*':'')));track.append(fill);bar.append(track,el('small','sr-bar-date',date(r.completedAt)));grid.append(bar);bars.push([bar,r]);
  }plot.append(grid);
 }
 for(const [id,label] of [['all','Semua nilai'],['final','Nilai final']]){const b=btn(label,'sr-filter',()=>{filter=id;draw();});b.dataset.value=id;filters.append(b);}
 p.append(filters,plot,legend);if(m.pending)p.append(el('small','sr-note','* Nilai sementara belum menjadi nilai akhir Assessment.'));p.append(detail);draw();return p;
 }
 function overview(){
 const grid=el('div','sr-overview'),left=el('div','sr-left'),metrics=el('div','sr-metrics');
 let progress=null;if(m.average!==null){progress=el('div','sr-metric-progress');progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Rata-rata nilai final');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow',String(m.average));const fill=el('span');fill.style.width=m.average+'%';progress.append(fill);}
 metrics.append(metric('Rata-rata nilaiku',m.average,m.finals.length?'Dari '+m.finals.length+' sesi nilai final':'Belum ada nilai final','report','/100',progress),metric('Nilai terbaikku',m.best,m.bestRow?'Nilai final terbaik dari 10 sesi terakhir':'Belum ada nilai final','trophy','/100',m.bestRow?el('strong','sr-metric-subject',subject(profile,m.bestRow.subjectId)):null),metric('Sesi belajarku',m.rows.length,'Maks. 10 sesi terakhir','book','sesi',el('strong','sr-metric-effort',m.rows.length?'Terus belajar!':'Yuk, mulai belajar!')));
 left.append(metrics,chart());const guidance=panel('Ayo lanjut belajar!','sr-guidance');
 guidance.append(guide('star',m.bestRow?'Pencapaianmu':'Mulai perjalananmu',m.bestRow?'Kamu berhasil mendapatkan nilai '+m.best+' di '+subject(profile,m.bestRow.subjectId)+'. Pertahankan!':'Selesaikan latihan untuk melihat hasil belajarmu.'));
 const go=btn('','sr-review-action',()=>{document.dispatchEvent(new CustomEvent('ubaybian:open-review',{detail:{profileId:profile.id}}));});go.append(el('span','','Mulai Review'),controlIcon('review'));
 guidance.append(guide('review','Tantangan kecil hari ini',m.review===null?'Yuk, lihat soal yang bisa kamu pelajari lagi.':m.review>0?'Yuk, coba ulangi beberapa soal yang belum kamu kuasai.':'Belum ada soal yang perlu diulang. Teruskan semangatmu!',m.review===0?null:go));
 guidance.append(guide('clock','Nilai Assessment',m.pending?'Ada '+m.pending+' hasil Assessment dengan nilai sementara.':'Tidak ada nilai sementara dalam rapor ini.'));grid.append(left,guidance);content.append(grid);
 }
 function history(){const p=panel('Riwayat belajarku');p.append(el('p','sr-note','Maksimal 10 sesi terakhir yang tersedia di rapor.'));if(!m.rows.length)p.append(empty());for(const r of m.rows){const row=el('div','sr-history-row'),name=el('div','sr-history-name'),result=el('div','sr-history-score'+(r.temporary?' sr-temp-text':''));name.append(el('strong','',subject(profile,r.subjectId)),el('small','',kind(r)+' · '+date(r.completedAt,true)));result.append(el('strong','',r.score===null?'—':r.score+' / 100'),el('small','',r.temporary?'Nilai sementara':r.score===null?'Belum tersedia':r.scoreStatus&&!['final','auto'].includes(r.scoreStatus)?'Status belum diketahui':'Nilai final'));row.append(name,result);p.append(row);}content.append(p);}
 function detail(){const p=panel('Detail hasil belajar');p.append(el('p','sr-note','Ringkasan dari maksimal 10 sesi terakhir.'));for(const [label,value] of [['Sesi tercatat di rapor',m.rows.length],['Sesi dengan nilai final',m.finals.length],['Rata-rata nilai final',m.average===null?'—':m.average+' / 100'],['Nilai final terbaik',m.best===null?'—':m.best+' / 100'],['Sesi dengan nilai sementara',m.pending],['Soal di Review',m.review??'—']]){const row=el('div','sr-detail-row');row.append(el('span','',label),el('strong','',String(value)));p.append(row);}p.append(el('p','sr-explainer','Nilai sementara berasal dari soal yang dinilai otomatis. Nilai final dapat berbeda setelah jawaban yang perlu diperiksa selesai dinilai. Rata-rata hanya menghitung nilai final yang tersedia.'));content.append(p);}
 function render(){nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===current)));content.replaceChildren();if(current==='overview')overview();else if(current==='history')history();else detail();}
 for(const [id,label] of labels){const b=btn(label,'sr-tab',()=>{current=id;render();});b.dataset.tab=id;nav.append(b);}render();return root;
}
