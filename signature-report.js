import {controlIcon} from './signature-ui.js?v=0.11.4';
import {subjectIllustration} from './signature-icons.js?v=0.12.1';
const el=(tag,cls='',copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy!==undefined)n.textContent=copy;return n;};
const numeric=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isFinite(Number(v))?Number(v):null;
const scoreOf=v=>{const n=numeric(v);return n!==null&&n>=0&&n<=100?n:null;};
const countOf=v=>{const n=numeric(v);return n!==null&&Number.isSafeInteger(n)&&n>=0?n:null;};
export function reportModel(dashboard={}){
 dashboard=dashboard??{};
 const rows=(Array.isArray(dashboard.report)?dashboard.report:[]).filter(r=>r&&typeof r==='object'&&!Array.isArray(r)).slice(0,10).map(r=>({...r,score:scoreOf(r.score),temporary:r.scoreStatus==='auto'}));
 const finals=rows.filter(r=>!r.temporary&&r.score!==null&&(r.scoreStatus==='final'||!r.scoreStatus));
 const bestRow=finals.reduce((best,r)=>!best||r.score>best.score?r:best,null);
 return {rows,finals,bestRow,average:finals.length?Math.round(finals.reduce((s,r)=>s+r.score,0)/finals.length):null,best:bestRow?.score??null,pending:rows.filter(r=>r.temporary).length,review:countOf(dashboard.stats?.reviewTotal)};
}
export function chartRows(model,filter='all'){return (filter==='final'?model.finals:model.rows.filter(r=>r.temporary||model.finals.includes(r))).filter(r=>r.score!==null).slice().reverse();}
const date=(value,time=false)=>{if(value==null||value==='')return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',...(time?{hour:'2-digit',minute:'2-digit'}:{}),timeZone:'Asia/Jakarta'}).format(d);};
const historyDate=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'});
const historyTime=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'});
const timestamp=value=>{if(value==null||value==='')return null;const d=new Date(value);return Number.isFinite(d.getTime())?d:null;};
export function historyGroups(rows,filter='all',limit=Infinity){
 const matches=(Array.isArray(rows)?rows:[]).filter(r=>filter==='all'||r.kind===filter||(filter==='practice'&&['quick','quick-practice','quick_practice'].includes(r.kind)));
 const sorted=matches.slice().sort((a,b)=>(timestamp(b.completedAt)?.getTime()??-Infinity)-(timestamp(a.completedAt)?.getTime()??-Infinity));
 const groups=new Map();
 for(const r of sorted.slice(0,limit)){const d=timestamp(r.completedAt),label=d?historyDate.format(d):'Tanggal belum tersedia';if(!groups.has(label))groups.set(label,[]);groups.get(label).push(r);}
 return {groups:[...groups].map(([label,rows])=>({label,rows})),total:sorted.length,shown:Math.min(sorted.length,limit)};
}
export function academicDetailModel(model){
 const practice=historyGroups(model.rows,'practice').total;
 const assessment=historyGroups(model.rows,'assessment').total;
 return {sessions:model.rows.length,practice,assessment,other:model.rows.length-practice-assessment,finals:model.finals.length,temporary:model.pending,unclassified:model.rows.length-model.finals.length-model.pending,average:model.average,best:model.best,bestRow:model.bestRow,review:model.review};
}
export function historyScoreStatus(row){if(row.score===null)return 'Nilai belum tersedia';if(row.temporary||row.scoreStatus==='auto')return 'Nilai sementara';if(row.scoreStatus&&row.scoreStatus!=='final')return 'Status belum diketahui';return 'Nilai final';}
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
 copy.append(el('p','sr-kicker','PERJALANAN BELAJARKU'),heading,el('p','sr-intro','Setiap latihan membantumu menjadi lebih baik.'),el('p','sr-profile','Grade '+profile.grade+' · '+profile.level+' · Maks. 10 sesi terakhir'));
 const art=el('div','sr-art'),img=el('img');img.src=profile.id==='bian'?'assets/bian-cosmic-scout.svg':'assets/ubay-cosmic-spider-bot.svg';img.alt='';art.append(img);hero.append(copy,art);root.append(hero);
 const nav=el('div','sr-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Bagian rapor');const content=el('div','sr-content');content.id='sr-panel-'+profile.id;content.setAttribute('role','tabpanel');content.tabIndex=0;root.append(nav,content);
 const labels=[['overview','Ringkasan'],['history','Riwayat belajar'],['detail','Detail nilai']];let current='overview',filter='all',selected=null,historyFilter='all',historyLimit=5;
 const empty=()=>{const n=el('div','sr-empty sr-empty-state'),mark=el('span','sr-empty-icon');mark.append(controlIcon('book'));const words=el('div');words.append(el('strong','','Belum ada sesi belajar'),el('p','','Yuk, mulai latihan untuk melihat perjalanan belajarmu di sini.'));n.append(mark,words);return n;};
 function chart(){
 const p=panel('Perkembangan nilaiku','sr-chart');p.append(el('p','sr-chart-hint','Pilih batang grafik untuk melihat hasil belajarmu.'));
 const filters=el('div','sr-filters'),plot=el('div','sr-plot'),detail=el('div','sr-chart-detail');filters.setAttribute('role','group');filters.setAttribute('aria-label','Jenis nilai');plot.setAttribute('role','group');plot.setAttribute('aria-label','Grafik nilai per sesi');detail.setAttribute('aria-live','polite');detail.setAttribute('aria-atomic','true');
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
   bar.setAttribute('aria-pressed',String(r===selected));bar.title=subject(profile,r.subjectId)+' · '+r.score+'/100';const track=el('span','sr-bar-track'),fill=el('span','sr-bar-fill');fill.style.height=r.score+'%';fill.append(el('span','sr-bar-value',r.score+(r.temporary?'*':'')));track.append(fill);bar.append(track,el('small','sr-bar-date',date(r.completedAt)));grid.append(bar);bars.push([bar,r]);
  }plot.append(grid);
  // Keep the most recent or selected session visible within the chart, not the whole page.
  const reveal=()=>{const active=grid.querySelector('[aria-pressed=true]');if(!active||!plot.isConnected)return;const a=active.getBoundingClientRect(),v=plot.getBoundingClientRect();if(a.left<v.left)plot.scrollLeft+=a.left-v.left-4;else if(a.right>v.right)plot.scrollLeft+=a.right-v.right+4;};
  requestAnimationFrame(reveal);
  grid.addEventListener('keydown',e=>{const i=bars.findIndex(([b])=>b===e.target);if(i<0)return;let j=e.key==='ArrowRight'?Math.min(i+1,bars.length-1):e.key==='ArrowLeft'?Math.max(i-1,0):e.key==='Home'?0:e.key==='End'?bars.length-1:null;if(j===null)return;e.preventDefault();bars[j][0].click();bars[j][0].focus({preventScroll:true});reveal();});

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
 guidance.append(guide('review','Tantangan kecil hari ini',m.review===null?'Yuk, lihat soal yang bisa kamu pelajari lagi.':m.review>0?'Mulai dari beberapa soal dulu. Setiap percobaan membantumu lebih paham.':'Belum ada soal yang perlu diulang. Teruskan semangatmu!',m.review===0?null:go));
 if(m.pending){const see=btn('','sr-inline-action',()=>activate('detail',true));see.append(el('span','','Lihat detail nilai'),controlIcon('chevron-right'));guidance.append(guide('clock','Nilai Assessment','Ada '+m.pending+' hasil Assessment dengan nilai sementara.',see));}grid.append(left,guidance);content.append(grid);const arcade=panel('Word Ladder · Demo progress','sr-word-ladder-preview');arcade.append(el('p','sr-note','Progres Arcade lokal, terpisah dari nilai dan coins akademik.'));const summary=el('div','wl-report-summary');arcade.append(summary);content.append(arcade);import('./word-ladder.js?v=0.21.6').then(({previewRewardStore})=>{if(!arcade.isConnected)return;const accountId='family:'+String(globalThis.UBAYBIAN_FAMILY_USERNAME||'keluarga').trim().toLowerCase();const data=previewRewardStore(localStorage,accountId,profile.id).summary();for(const [label,value] of [['Ladder selesai',data.completed],['Perfect ladder',data.perfect],['Tanpa hint',data.independent],['Demo XP',data.totalXp]]){const item=el('div');item.append(el('small','',label),el('strong','',String(value)));summary.append(item);}if(data.best)arcade.append(el('p','sr-note','Tantangan perfect terbaik: '+data.best.difficulty+' · '+data.best.length+' huruf · '+data.best.moves+' langkah.'));}).catch(()=>{if(arcade.isConnected)summary.textContent='Progres lokal belum tersedia.';});
 }
 function history(){
 const p=panel('Riwayat belajarku','sr-history');p.append(el('p','sr-history-intro','Lihat kembali pelajaran yang sudah kamu kerjakan.'));
 const filters=el('div','sr-history-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Jenis sesi belajar');
 const list=el('div','sr-history-list');const footer=el('div','sr-history-footer');const count=el('p','sr-history-count');count.setAttribute('aria-live','polite');count.setAttribute('aria-atomic','true');
 const more=btn('','sr-history-more',()=>{historyLimit=Infinity;draw();const next=list.querySelector('[data-new-history="true"]');if(next){next.tabIndex=-1;next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});}});more.append(el('span','','Lihat sesi lainnya'),controlIcon('chevron-down'));
 function draw(){
  filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===historyFilter)));
  list.replaceChildren();const data=historyGroups(m.rows,historyFilter,historyLimit);let index=0;
  if(!data.total)list.append(m.rows.length?el('p','sr-empty','Belum ada sesi '+(historyFilter==='assessment'?'Assessment':'Practice')+' dalam riwayat ini.'):empty());
  for(const group of data.groups){
   const section=el('section','sr-history-day');const heading=el('h3','sr-history-date');heading.append(controlIcon('clock'),el('span','',group.label));section.append(heading);
   const entries=el('ul','sr-history-entries');
   for(const r of group.rows){
    const row=el('li','sr-history-row');if(index++===5)row.dataset.newHistory='true';
    const mark=el('span','sr-history-art');mark.dataset.subject=r.subjectId||'';
    mark.append(profile.subjects.some(s=>s[0]===r.subjectId)?subjectIllustration(r.subjectId):controlIcon('book'));
    const name=el('div','sr-history-name');name.append(el('strong','',subject(profile,r.subjectId)));
    const meta=el('div','sr-history-meta'),session=el('span','sr-history-kind',kind(r));session.dataset.kind=r.kind||'';
    const d=timestamp(r.completedAt);meta.append(session);if(d)meta.append(el('span','sr-history-time',historyTime.format(d)));name.append(meta);
    const result=el('div','sr-history-score'+(r.temporary?' sr-temp-text':'')),value=el('strong','sr-history-value',r.score===null?'—':String(r.score));if(r.score!==null)value.append(el('span','sr-unit',' /100'));
    const label=el('small','sr-history-status',historyScoreStatus(r));if(r.temporary&&r.score!==null)label.prepend(controlIcon('clock'));
    result.append(value,label);row.append(mark,name,result);entries.append(row);
   }section.append(entries);list.append(section);
  }
  count.textContent=data.total?'Menampilkan '+data.shown+' dari '+data.total+' sesi':'Tidak ada sesi yang ditampilkan.';
  more.hidden=data.shown>=data.total;
 }
 for(const [id,label] of [['all','Semua sesi'],['practice','Practice'],['assessment','Assessment']]){const b=btn(label,'sr-filter',()=>{historyFilter=id;historyLimit=5;draw();});b.dataset.value=id;filters.append(b);}
 footer.append(count,more);p.append(filters,list,footer);draw();content.append(p);
 }
 function detail(){
 const d=academicDetailModel(m),wrap=el('div','sr-academic');
 const intro=el('header','sr-academic-intro');intro.append(el('h2','','Detail hasil belajar'),el('p','','Ringkasan dari maksimal 10 sesi terakhir di rapor.'));wrap.append(intro);
 const grid=el('div','sr-academic-grid');
 function academicCard(title,icon,tone,label,value,unit,note){
  const card=el('section','sr-panel sr-academic-card');card.dataset.tone=tone;
  const head=el('div','sr-academic-heading'),mark=el('span','sr-academic-icon');mark.append(controlIcon(icon));head.append(mark,el('h3','',title));
  const focus=el('div','sr-academic-focus'),number=el('div','sr-academic-number');number.append(el('strong','',value==null?'—':String(value)));if(value!=null)number.append(el('span','sr-unit',unit));focus.append(el('p','sr-academic-label',label),number,el('small','',note));
  const list=el('dl','sr-academic-list');card.append(head,focus,list);grid.append(card);
  return list;
 }
 function line(list,label,value,tone='',note=''){const row=el('div','sr-academic-line'),term=el('dt','',label),val=el('dd',tone? 'sr-academic-'+tone:'',value==null?'—':String(value));if(note)val.append(el('small','',note));row.append(term,val);list.append(row);}
 const scores=academicCard('Ringkasan nilai','report','blue','Rata-rata nilai final',d.average,'/100',d.finals?'Dari '+d.finals+' sesi dengan nilai final':'Belum ada nilai final');
 line(scores,'Nilai final terbaik',d.best,'',d.bestRow?subject(profile,d.bestRow.subjectId):'');
 line(scores,'Sesi dengan nilai final',d.finals);
 line(scores,'Sesi dengan nilai sementara',d.temporary,'temporary');
 if(d.unclassified)line(scores,'Sesi tanpa nilai final atau sementara',d.unclassified);
 const activity=academicCard('Aktivitas belajar','book','mint','Sesi terakhir di rapor',d.sessions,'sesi',d.sessions?'Practice dan Assessment yang tercatat.':'Belum ada sesi belajar di rapor.');
 line(activity,'Practice',d.practice);line(activity,'Assessment',d.assessment);if(d.other)line(activity,'Sesi lainnya',d.other);
 line(activity,'Soal di Review',d.review,'',d.review===null?'Jumlah belum tersedia':'Jumlah seluruh soal yang perlu diulang');
 wrap.append(grid);
 const info=el('section','sr-academic-info'),icon=el('span','sr-academic-info-icon'),words=el('div');icon.append(controlIcon('info'));
 words.append(el('h3','','Bagaimana nilai dihitung?'),el('p','','Rata-rata dan nilai terbaik hanya dihitung dari nilai final. Nilai sementara Assessment berasal dari soal yang dinilai otomatis dan dapat berubah setelah pemeriksaan jawaban selesai.'));
 info.append(icon,words);wrap.append(info);
 const scope=el('p','sr-academic-scope','Quick Practice yang tercatat sebagai Practice ikut dihitung di Practice. Soal di Review mencakup seluruh antrean belajar.');wrap.append(scope);
 content.append(wrap);
 }
 function render(){nav.querySelectorAll('button').forEach(b=>{const active=b.dataset.tab===current;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});content.setAttribute('aria-labelledby','sr-tab-'+profile.id+'-'+current);content.replaceChildren();if(current==='overview')overview();else if(current==='history')history();else detail();}
 function activate(id,focus=false){if(id!==current){current=id;render();}if(focus)nav.querySelector('[data-tab="'+id+'"]')?.focus({preventScroll:true});}
 const icons=['report','clock','book'];
 for(const [i,[id,label]] of labels.entries()){const b=btn('','sr-tab',()=>activate(id));b.append(controlIcon(icons[i]),el('span','',label));b.dataset.tab=id;b.id='sr-tab-'+profile.id+'-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls',content.id);nav.append(b);}
 nav.addEventListener('keydown',e=>{const i=labels.findIndex(([id])=>id===e.target.dataset.tab);if(i<0)return;const next=e.key==='ArrowRight'?(i+1)%labels.length:e.key==='ArrowLeft'?(i+labels.length-1)%labels.length:e.key==='Home'?0:e.key==='End'?labels.length-1:null;if(next===null)return;e.preventDefault();activate(labels[next][0],true);});
 render();return root;
}
