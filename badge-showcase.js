import {levelUp,showRobotLevelUp} from './robot-lab.js?v=0.19.1.1';
import { apiBase, backendEnabled } from './config.js';
import {createChoiceMenu,controlIcon,setActionContent,setNavigationContent} from './signature-ui.js?v=0.11.4';
import { createApiClient } from './api.js?v=0.19.1.1';

const api = backendEnabled ? createApiClient(apiBase) : null;
const cache = new Map();
const rackState = new WeakMap();
let emblemSerial=0;
const CATEGORY_ORDER = ['consistency', 'practice', 'mastery', 'growth', 'assessment'];
const CATEGORY_META = Object.freeze({
  consistency: { label: 'Consistency', icon: '🔥' },
  practice: { label: 'Practice', icon: '🌟' },
  mastery: { label: 'Mastery', icon: '🏆' },
  growth: { label: 'Growth', icon: '🌱' },
  assessment: { label: 'Assessment', icon: '📝' },
});
const RARITY_LABEL = Object.freeze({ common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' });
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function node(tag, cls = '', text = '') {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== '') el.textContent = text;
  return el;
}

function profileId() {
  return String(document.body.dataset.profile || location.hash.replace(/^#\/?/, '').split('/')[0] || '').trim();
}

async function loadBadges(id, force = false) {
  if (!api || !id) return [];
  const cached = cache.get(id);
  if (!force && cached && Date.now() - cached.at < 60000) return cached.badges;
  const dashboard = await api.dashboard(id);
  const badges = Array.isArray(dashboard?.badges) ? dashboard.badges : [];
  cache.set(id, { at: Date.now(), badges });
  return badges;
}

function badgeKey(item) {
  return String(item?.id || `${item?.badgeId || 'badge'}:${item?.scopeKey || ''}`);
}

function uniquePush(target, item) {
  if (!item || target.some((entry) => badgeKey(entry) === badgeKey(item))) return;
  target.push(item);
}

function selectFeatured(badges) {
  const byPriority = [...badges].sort((a, b) =>
    Number(b.priority || 0) - Number(a.priority || 0)
    || Number(b.tier || 1) - Number(a.tier || 1)
    || Number(b.upgradedAt || b.unlockedAt || 0) - Number(a.upgradedAt || a.unlockedAt || 0)
  );
  const newest = [...badges].sort((a, b) => Number(b.upgradedAt || b.unlockedAt || 0) - Number(a.upgradedAt || a.unlockedAt || 0))[0];
  const featured = [];
  uniquePush(featured, byPriority.find((item) => item.category === 'mastery' && Number(item.tier || 1) >= 2) || byPriority[0]);
  uniquePush(featured, newest);
  for (const item of byPriority) {
    if (featured.length >= 3) break;
    uniquePush(featured, item);
  }
  return featured.slice(0, 3);
}

function displayName(item) {
  return String(item?.name || 'Achievement');
}

/* Artwork maps stable backend badge IDs, not translated names or earned criteria. */
function collectibleEmblem(item) {
  const ns='http://www.w3.org/2000/svg';
  const shapes={
    common:['M32 6 55 18v23q0 16-23 28Q9 57 9 41V18Z','M32 12 49 21v20q0 12-17 21-17-9-17-21V21Z','#8294a6','#e4edf4'],
    uncommon:['M32 4 57 18v32L32 72 7 50V18Z','M32 11 50 22v25L32 64 14 47V22Z','#438e77','#d0eee3'],
    rare:['M32 2 40 10 52 8 55 20 64 30 58 42 60 54 47 58 40 70 32 65 24 70 17 58 4 54 6 42 0 30 9 20 12 8 24 10Z','M32 12 50 23v26L32 61 14 49V23Z','#8262b7','#e6dcf7'],
    legendary:['M32 1 42 11 55 9 57 22 64 32 57 44 59 57 46 60 32 74 18 60 5 57 7 44 0 32 7 22 9 9 22 11Z','M32 13 51 24v26L32 64 13 50V24Z','#b17b23','#ffedb1']
  };
  const inkByCategory={consistency:'#a65b23',practice:'#2d679f',mastery:'#6749a3',growth:'#347a65',assessment:'#88611c'};
  const glyph={
    'learning-streak':'<path d="M32 13c7 9 1 13 5 18 4-2 6-6 6-6 11 15 3 26-11 26S12 38 22 25c0 6 3 9 5 9 5-7 2-12 5-21Z"/>',
    'perfect-score':'<circle cx="32" cy="35" r="15" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="35" r="8" fill="none" stroke="currentColor" stroke-width="3"/><path d="m28 35 4 4 15-17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    'study-habit':'<path d="M16 22q8-4 16 3 8-7 16-3v24q-8-3-16 4-8-7-16-4Z"/><path d="M32 25v24M21 29l7 2m-7 5 7 2m9-7 7-2m-7 9 7-2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    'questions-answered':'<path d="M27 17h10q10 0 10 9 0 6-9 10l-3 4h-7v-4q0-5 7-9 4-3 0-4h-8z"/><circle cx="32" cy="47" r="4"/><path d="M16 29v14m32-14v14" stroke="currentColor" fill="none" stroke-width="2" opacity=".5"/>',
    'challenge-accepted':'<path d="M32 14q15 10 11 26l-7 6h-8l-7-6q-4-16 11-26Z"/><circle cx="32" cy="30" r="5" fill="#fff"/><path d="m20 34-7 11 12-3m19-8 7 11-12-3M28 48l4 8 4-8"/>',
    'multi-subject-mastery':'<path d="m32 17 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z"/><path d="m15 17 2 5 6 1-4 4m30-10-2 5-6 1 4 4" fill="none" stroke="currentColor" stroke-width="2"/>',
    'recovery':'<path d="M18 32a14 14 0 0 1 25-7l4 4v-9m0 9H37M46 40a14 14 0 0 1-25 7l-4-4v9m0-9h10" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="m26 36 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5"/>',
    'review-clear':'<rect x="17" y="18" width="30" height="36" rx="5"/><path d="m22 29 3 3 5-6m3 4h9m-20 9 3 3 5-6m3 4h9m-20 9 3 3 5-6m3 4h9" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
    'assessment-journey':'<path d="M20 16h18l8 8v29H20Z"/><path d="M38 16v10h8M26 32h14m-14 7h14m-14 7h9" stroke="#fff" fill="none" stroke-width="2"/>',
    'assessment-performance':'<path d="m32 16 5 10 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z"/><path d="m26 34 4 4 9-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    'semester-finisher':'<path d="m12 28 20-12 20 12-20 11zM20 36v10q12 10 24 0V36Z"/><path d="M48 31v15" stroke="currentColor" stroke-width="3" fill="none"/>',
    fallback:'<path d="m32 18 5 11 12 2-9 9 2 12-10-6-10 6 2-12-9-9 12-2z"/>'
  };
  const subjectSymbols={
    'bahasa-indonesia':glyph['study-habit'],pai:glyph['study-habit'],paibp:glyph['study-habit'],
    math:'<rect x="21" y="16" width="22" height="38" rx="4"/><path d="M26 22h12v7H26zM26 35h4m4 0h4m-12 7h4m4 0h4m-12 7h4m4 0h4" stroke="#fff" stroke-width="2" fill="none"/>',
    science:'<path d="M28 15h9v7h-9zm-2 7h12v8H26zm3 8h6v9h-6zM17 43h24v4H17zm-3 9h36v4H14z"/><path d="M37 29q14 4 11 16l-7 8" stroke="currentColor" stroke-width="5" fill="none"/>',
    english:'<path d="M19 18h26q6 0 6 6v15q0 6-6 6H31l-10 9v-9h-2q-6 0-6-6V24q0-6 6-6Z"/><path d="M21 36l5-11 5 11m-8-4h6m6-7h11m-5 0v11" stroke="#fff" fill="none" stroke-width="2"/>',
    pancasila:'<path d="M19 53V17" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M23 20q9-5 25 0v13q-13-5-25 0z"/><path d="M23 33q12-5 25 0v12q-13-5-25 0z" fill="#fff" stroke="currentColor"/>',
    informatika:'<rect x="12" y="19" width="40" height="27" rx="4"/><path d="m25 26-6 6 6 6m14-12 6 6-6 6m-5-13-4 14" stroke="#fff" fill="none" stroke-width="2"/><path d="M29 46h6v7h9v3H20v-3h9z"/>',
    'global-citizenship':'<circle cx="32" cy="34" r="18"/><ellipse cx="32" cy="34" rx="8" ry="18" fill="none" stroke="#fff" stroke-width="1.7"/><path d="M14 34h36M17 25h30M17 43h30" stroke="#fff" stroke-width="1.5"/>'
  };
  const rarity=Object.hasOwn(shapes,item?.rarity)?item.rarity:'common';
  const [outer,inner,metal,paper]=shapes[rarity];
  const ink=inkByCategory[item?.category]||'#526b80';
  const key=item?.badgeId;
  const symbol=key==='subject-mastery'?(subjectSymbols[item?.subjectKey||item?.scopeKey]||glyph.fallback):glyph[key]||glyph.fallback;
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','-3 -3 70 84');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.dataset.artwork=key==='subject-mastery'?'subject-mastery:'+String(item?.subjectKey||item?.scopeKey||''):Object.hasOwn(glyph,key)?key:'category-fallback';svg.dataset.rarity=rarity;
  const ribbon=rarity==='common'?'':'<path d="M16 53 11 78l21-9 21 9-5-25" fill="'+metal+'" opacity=".75"/>';
  const ornament=rarity==='legendary'?'<path d="M17 10 13 0 25 6 32-2 39 6 51 0 47 10" fill="#f6ca65" stroke="#b17b23" stroke-width="1.5"/><path d="M9 15 4 7m51 8 5-8M4 60l-4 5m60-5 4 5" stroke="#d6a848" stroke-width="1.6" stroke-linecap="round"/>':rarity==='rare'?'<path d="m9 20 3-8 8-2m24 51 8-3 3-8" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>':'';
  const metalId='ub-metal-'+(++emblemSerial),faceId=metalId+'-face';
  const gradient='<defs><linearGradient id="'+metalId+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+metal+'"/><stop offset=".24" stop-color="'+paper+'"/><stop offset=".48" stop-color="'+metal+'"/><stop offset=".77" stop-color="'+metal+'"/><stop offset="1" stop-color="'+paper+'"/></linearGradient><linearGradient id="'+faceId+'" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset=".4" stop-color="'+paper+'"/><stop offset="1" stop-color="'+paper+'"/></linearGradient></defs>';
  svg.innerHTML=gradient+ribbon+'<path d="'+outer+'" fill="url(#'+metalId+')" stroke="'+metal+'" stroke-width=".9"/><path d="'+inner+'" fill="url(#'+faceId+')" stroke="#fff" stroke-opacity=".8" stroke-width="1.2"/><circle cx="32" cy="35" r="22" fill="'+ink+'" opacity=".07"/><circle cx="32" cy="35" r="22" fill="none" stroke="'+metal+'" stroke-opacity=".4"/><g fill="'+ink+'" color="'+ink+'" transform="translate(32 35) scale(.82) translate(-32 -35)">'+symbol+'</g>'+ornament;
  return svg;
}
function createBadgeChip(item, { spotlight = false, latest = false } = {}) {
  const chip = node('div', `badge-chip badge-showcase-item${spotlight ? ' is-spotlight' : ''}${latest ? ' is-latest' : ''}`);
  chip.dataset.badgeKey = badgeKey(item);
  const emoji = node('span', 'emoji', item?.emoji || '🏅');
  // Compact Home uses a designed medallion; the full gallery retains each badge's original art.
  if (document.querySelector('.signature-layout')) {
    emoji.classList.add('signature-badge-medal');
    emoji.dataset.category = CATEGORY_ORDER.includes(item?.category) ? item.category : 'growth';
    emoji.replaceChildren(collectibleEmblem(item));
    emoji.setAttribute('aria-hidden','true');
  }
  const copy = node('div', 'badge-text');
  const nameRow = node('div', 'badge-showcase-name-row');
  nameRow.append(node('span', 'badge-name', displayName(item)));
  if (spotlight) nameRow.append(node('span', 'badge-spotlight-label', 'SPOTLIGHT'));
  else if (latest) nameRow.append(node('span', 'badge-new-label', 'NEW'));
  copy.append(nameRow, node('span', 'badge-desc', String(item?.description || 'Achievement terbuka.')));
  chip.append(emoji, copy);
  return chip;
}

function latestKey(badges) {
  return badgeKey([...badges].sort((a, b) => Number(b.upgradedAt || b.unlockedAt || 0) - Number(a.upgradedAt || a.unlockedAt || 0))[0]);
}

function replaceSpotlight(slot, item) {
  if (!slot || !item) return;
  const next = createBadgeChip(item, { spotlight: true });
  next.classList.add('badge-spotlight-enter');
  slot.replaceChildren(...next.childNodes);
  slot.dataset.badgeKey = badgeKey(item);
  slot.className = 'badge-chip badge-showcase-item is-spotlight badge-spotlight-enter';
  requestAnimationFrame(() => slot.classList.remove('badge-spotlight-enter'));
}

function stopRack(card) {
  const old = rackState.get(card);
  if (old?.timer) clearInterval(old.timer);
  rackState.delete(card);
}

function contextLabel(item) {
  const parts = [];
  if (item?.tierLabel) parts.push(item.tierLabel);
  if (item?.rarity) parts.push(RARITY_LABEL[item.rarity] || item.rarity);
  if (item?.grade) parts.push(`Grade ${item.grade}`);
  if (item?.semester) parts.push(`Semester ${item.semester}`);
  if (item?.academicYear) parts.push(item.academicYear);
  return parts.join(' · ');
}

function closeGallery(overlay) {
  if (!overlay) return;
  overlay.classList.add('is-closing');
  document.body.classList.remove('badge-gallery-open');
  setTimeout(() => overlay.remove(), reduceMotion ? 0 : 160);
}

// Sort copies of earned records. Unknown rarity sorts last.
export function sortAchievements(items,mode='rarity'){
 const rank=x=>['common','uncommon','rare','legendary'].indexOf(x?.rarity);
 const date=x=>Number(x?.upgradedAt||x?.unlockedAt||0)||0;
 const name=(a,b)=>displayName(a).localeCompare(displayName(b),'id');
 return [...items].sort((a,b)=>mode==='name'?name(a,b):mode==='newest'?date(b)-date(a)||name(a,b):rank(b)-rank(a)||date(b)-date(a)||name(a,b));
}
export function newAchievements(before,after){
 if(!Array.isArray(before)||!Array.isArray(after))return [];
 const old=new Map(before.map(x=>[badgeKey(x),Number(x.tier||1)]));
 return sortAchievements(after.filter(x=>!old.has(badgeKey(x))||Number(x.tier||1)>old.get(badgeKey(x))));
}
export async function captureAchievementBaseline(id){
 if(!api||!id)return null;
 try{const data=await api.dashboard(id,{force:true});return data?{id,badges:Array.isArray(data.badges)?data.badges.map(x=>({...x})):null,stats:data.stats?{...data.stats,level:data.stats.level?{...data.stats.level}:null}:null}:null;}catch{return null;}
}
const handledSessionBaselines=new WeakSet();
export async function celebrateSessionAchievements(id,baseline,anchor){
 if(!api||!id||baseline?.id!==id||!anchor?.isConnected||handledSessionBaselines.has(baseline))return;
 handledSessionBaselines.add(baseline);const route=location.hash;
 try{
  const data=await api.dashboard(id,{force:true});cache.delete(id);
  if(profileId()!==id||!anchor.isConnected||location.hash!==route||(data?.profileId&&data.profileId!==id))return;
  const earned=newAchievements(baseline.badges,data?.badges);
  const badges=()=>{if(earned.length&&profileId()===id&&anchor.isConnected&&location.hash===route)showAchievementCelebration(earned,{anchor,before:baseline.badges??[]});};
  const change=levelUp(baseline.stats,data?.stats);
  if(!change||!showRobotLevelUp(change,{anchor,onClose:badges}))badges();
 }catch{/* A celebration must never block the learning result. */}
}
export function showAchievementCelebration(items,{anchor=null,before=[]}={}){
 if(!Array.isArray(items)||!items.length||document.querySelector('dialog[open]')||(anchor&&!anchor.isConnected))return;
 const opener=document.activeElement,modal=node('dialog','signature-celebration');modal.setAttribute('aria-labelledby','celebration-title');
 let index=0;const old=new Map(before.map(x=>[badgeKey(x),x]));
 const kicker=node('p','celebration-kicker'),art=node('div','celebration-art'),title=node('h2','');title.id='celebration-title';
 const rarity=node('p','celebration-rarity'),description=node('p','celebration-description'),counter=node('p','celebration-counter');
 const next=node('button','celebration-next');next.type='button';
 const close=node('button','celebration-close');close.append(controlIcon('close'));close.type='button';close.setAttribute('aria-label','Tutup perayaan');
 function render(){
  const item=items[index];modal.dataset.rarity=Object.hasOwn(RARITY_LABEL,item.rarity)?item.rarity:'common';
  kicker.textContent=old.has(badgeKey(item))?'BADGE NAIK TINGKAT':'BADGE BARU DIPEROLEH';art.replaceChildren(collectibleEmblem(item));
  title.textContent=displayName(item);rarity.textContent=RARITY_LABEL[item.rarity]||'';description.textContent=String(item.description||'Selamat atas pencapaianmu!');
  counter.textContent=items.length>1?(index+1)+' / '+items.length+' penghargaan':'';
  setActionContent(next,index+1<items.length?'Lanjut':'Luar biasa!',index+1<items.length?'chevron':'tick',{trailing:true});
 }
 function dismiss(){if(modal.open)modal.close();}
 next.addEventListener('click',()=>{if(++index<items.length)render();else dismiss();});close.addEventListener('click',dismiss);
 window.addEventListener('hashchange',dismiss);
 modal.addEventListener('close',()=>{window.removeEventListener('hashchange',dismiss);modal.remove();if(opener?.isConnected)opener.focus();else if(anchor?.isConnected)anchor.querySelector('button')?.focus();},{once:true});
 modal.append(close,kicker,art,title,rarity,description,counter,next);render();document.body.append(modal);modal.showModal();next.focus();
}

// Signature Trophy Room: a native modal, with a single scrollable collection surface.
function openTrophyRoom(badges,id) {
  const previous=document.querySelector('.signature-trophy');
  if(previous?.open)previous.close();
  previous?.remove();
  const opener=document.activeElement;
  const modal=node('dialog','signature-trophy');
  modal.setAttribute('aria-labelledby','trophy-title');
  const close=node('button','trophy-close');close.append(controlIcon('close'));close.type='button';close.setAttribute('aria-label','Tutup Trophy Room');
  const hero=node('header','trophy-hero');
  const heroText=node('div','trophy-hero-copy');
  const name=id==='ubay'?'Ubay':id==='bian'?'Bian':'';
  const title=node('h2','','Trophy Room');title.id='trophy-title';
  heroText.append(node('span','trophy-kicker','UBAYBIAN / ACHIEVEMENTS'),title,node('p','',name?'Koleksi pencapaian '+name+'. Setiap langkah belajar berarti.':'Koleksi pencapaian belajar.'));
  const featured=[...badges].sort((a,b)=>(['common','uncommon','rare','legendary'].indexOf(b.rarity)-['common','uncommon','rare','legendary'].indexOf(a.rarity))||Number(b.priority||0)-Number(a.priority||0)||Number(b.upgradedAt||0)-Number(a.upgradedAt||0))[0];
  const art=node('div','trophy-hero-art');
  if(featured){
    const feature=node('button','trophy-feature');feature.type='button';
    const featureArt=node('span','trophy-feature-art');featureArt.append(collectibleEmblem(featured));
    const featureCopy=node('span','trophy-feature-copy');featureCopy.append(node('span','trophy-feature-label','BADGE UNGGULAN'),node('strong','',displayName(featured)),node('span','',RARITY_LABEL[featured.rarity]||''));
    feature.append(featureArt,featureCopy);feature.addEventListener('click',()=>showDetail(featured,feature));art.append(feature);
  }else{art.append(collectibleEmblem({category:'mastery',rarity:'common'}));}
  const back=node('button','trophy-back trophy-header-back sig-button sig-button-tertiary sig-nav-button');setNavigationContent(back,'Trophy Room');back.type='button';back.hidden=true;back.addEventListener('click',showGrid);
  hero.append(heroText,art,back,close);
  const metrics=node('div','trophy-metrics');
  const categories=[...CATEGORY_ORDER,...new Set(badges.map(b=>b.category||'other').filter(c=>!CATEGORY_ORDER.includes(c)))];
  const categoryName=c=>CATEGORY_META[c]?.label||(c==='other'?'Lainnya':String(c));
  const rareCount=badges.filter(b=>b.rarity==='rare'||b.rarity==='legendary').length;
  const catCount=new Set(badges.map(b=>b.category||'other')).size;
  for(const [value,label] of [[badges.length,'Badge diperoleh'],[rareCount,'Rare & Legendary'],[catCount,'Kategori diperoleh']]){
    const metric=node('div','trophy-metric');metric.append(node('strong','',String(value)),node('span','',label));metrics.append(metric);
  }
  const controls=node('div','trophy-controls');
  const filters=node('div','trophy-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter kategori badge');
  const count=node('span','trophy-count');count.setAttribute('aria-live','polite');
  const sortWrap=node('div','trophy-sort-wrap');
  const sort=createChoiceMenu({label:'Urutkan badge',value:'rarity',options:[{value:'rarity',label:'Rarity tertinggi',icon:'gem',description:'Penghargaan paling langka'},{value:'newest',label:'Terbaru',icon:'clock',description:'Pencapaian terbaru'},{value:'name',label:'Nama A–Z',icon:'alphabet',description:'Urutan alfabetis'}],onChange:render});
  sortWrap.append(count,sort.element);controls.append(filters,sortWrap);
  modal.addEventListener('pointerdown',e=>{if(!sort.element.contains(e.target))sort.close();});
  const body=node('div','trophy-body');
  const grid=node('div','trophy-grid');
  const detail=node('section','trophy-detail');detail.hidden=true;
  body.append(grid,detail);
  modal.append(hero,metrics,controls,body);
  let selected='all',lastCard=null,collectionScroll=0;
  const filterButtons=new Map();
  function rarity(item){return Object.hasOwn(RARITY_LABEL,item?.rarity)?item.rarity:'unknown';}
  function rarityText(item){return RARITY_LABEL[rarity(item)]||(item?.rarity?String(item.rarity):'');}
  function showGrid(){
    detail.hidden=true;grid.hidden=false;controls.hidden=false;metrics.hidden=false;heroText.hidden=false;art.hidden=false;back.hidden=true;
    modal.classList.remove('is-detail');modal.setAttribute('aria-labelledby','trophy-title');body.scrollTop=collectionScroll;
    if(lastCard?.isConnected)lastCard.focus({preventScroll:true});else filterButtons.get(selected)?.focus();
  }
  function showDetail(item,card){
    if(detail.hidden)collectionScroll=body.scrollTop;
    lastCard=card;sort.close();grid.hidden=true;controls.hidden=true;metrics.hidden=true;heroText.hidden=true;art.hidden=true;back.hidden=false;detail.hidden=false;detail.replaceChildren();
    modal.classList.add('is-detail');modal.setAttribute('aria-labelledby','trophy-detail-title');
    const panel=node('div','trophy-detail-panel rarity-'+rarity(item));
    const emblem=node('div','trophy-detail-art');emblem.append(collectibleEmblem(item));
    const copy=node('div','trophy-detail-copy');
    copy.append(node('span','trophy-card-category',categoryName(item.category||'other')));
    const label=rarityText(item);if(label)copy.append(node('span','trophy-rarity',label));
    const detailTitle=node('h3','',displayName(item));detailTitle.id='trophy-detail-title';
    copy.append(detailTitle,node('p','',String(item.description||'Badge telah diperoleh.')));
    const context=contextLabel({...item,rarity:null});if(context)copy.append(node('p','trophy-context',context));
    const dates=node('dl','trophy-dates');
    for(const [label,value] of [['Diperoleh',item.unlockedAt],['Ditingkatkan',Number(item.upgradedAt)>Number(item.unlockedAt)?item.upgradedAt:null]]){const time=Number(value);if(Number.isFinite(time)&&time>0&&time<=8640000000000000){dates.append(node('dt','',label),node('dd','',new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(time))));}}
    if(dates.childElementCount)copy.append(dates);
    const earned=node('p','trophy-earned');earned.append(controlIcon('check'),node('span','','Penghargaan diperoleh'));copy.append(earned);
    panel.append(emblem,copy);detail.append(panel);body.scrollTop=0;back.focus();
  }
  function render(){
    grid.replaceChildren();detail.hidden=true;grid.hidden=false;controls.hidden=false;
    const items=sortAchievements(badges.filter(b=>selected==='all'||(b.category||'other')===selected),sort.value);
    count.textContent=selected==='all'?'':items.length+' badge';count.hidden=selected==='all';
    for(const [key,button] of filterButtons)button.setAttribute('aria-pressed',String(key===selected));
    if(!items.length){const empty=node('div','trophy-empty');empty.append(collectibleEmblem({category:selected==='all'?'growth':selected}),node('h3','','Belum ada badge'),node('p','','Lanjutkan belajar untuk mengisi koleksi pencapaianmu.'));grid.append(empty);}
    for(const item of items){
      const card=node('button','trophy-card rarity-'+rarity(item));card.type='button';
      const emblem=node('div','trophy-card-art');emblem.append(collectibleEmblem(item));
      const label=rarityText(item);
      const meta=node('div','trophy-card-meta');
      if(label)meta.append(node('span','trophy-rarity',label));
      meta.append(node('span','trophy-card-category',categoryName(item.category||'other')));
      card.append(emblem,node('strong','',displayName(item)),meta);
      card.addEventListener('click',()=>showDetail(item,card));grid.append(card);
    }
    body.scrollTop=0;
  }
  for(const c of ['all',...categories]){
    const n=c==='all'?badges.length:badges.filter(b=>(b.category||'other')===c).length;
    const button=node('button','trophy-filter',(c==='all'?'Semua':categoryName(c))+' · '+n);button.type='button';
    filterButtons.set(c,button);button.addEventListener('click',()=>{selected=c;render();});filters.append(button);
  }
  function dismiss(){if(modal.open)modal.close();}
  close.addEventListener('click',dismiss);
  modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
  modal.addEventListener('cancel',e=>{if(sort.expanded){e.preventDefault();sort.close(true);}else if(!detail.hidden){e.preventDefault();showGrid();}});
  const onRoute=()=>dismiss();window.addEventListener('hashchange',onRoute);
  modal.addEventListener('close',()=>{window.removeEventListener('hashchange',onRoute);document.body.classList.remove('badge-gallery-open');modal.remove();if(opener?.isConnected)opener.focus();},{once:true});
  render();document.body.append(modal);modal.showModal();document.body.classList.add('badge-gallery-open');close.focus();
}

function openGallery(badges, id) {
  if(document.querySelector('.signature-layout')){openTrophyRoom(badges,id);return;}
  document.querySelector('.badge-gallery-overlay')?.remove();
  const signature = Boolean(document.querySelector('.signature-layout'));
  const overlay = node('div', 'badge-gallery-overlay'+(signature?' signature-collection':''));
  overlay.setAttribute('role', 'presentation');
  const dialog = node('section', 'badge-gallery-dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'badge-gallery-title');

  const top = node('div', 'badge-gallery-top');
  const heading = node('div', 'badge-gallery-heading');
  const icon = node('span', 'badge-gallery-icon', signature?'':'🏅');
  if(signature)icon.append(collectibleEmblem({category:'mastery'}));
  const headingCopy = node('div');
  const kicker = node('span', 'badge-gallery-kicker', 'ACHIEVEMENT COLLECTION');
  const title = node('h2', '', 'Badge Collection');
  title.id = 'badge-gallery-title';
  headingCopy.append(kicker, title, node('p', '', `${badges.length} badge sudah terbuka untuk ${id === 'ubay' ? 'Ubay' : id === 'bian' ? 'Bian' : 'profil ini'}.`));
  heading.append(icon, headingCopy);
  const close = node('button', 'badge-gallery-close');close.append(controlIcon('close'));
  close.type = 'button';
  close.setAttribute('aria-label', 'Tutup koleksi badge');
  top.append(heading, close);

  const body = node('div', 'badge-gallery-body');
  for (const category of CATEGORY_ORDER) {
    const items = badges.filter((item) => item.category === category);
    if (!items.length) continue;
    const meta = CATEGORY_META[category];
    const section = node('section', 'badge-gallery-section');
    const sectionHead = node('div', 'badge-gallery-section-head');
    sectionHead.append(node('h3', '', signature?meta.label:`${meta.icon} ${meta.label}`), node('span', '', `${items.length} badge`));
    const grid = node('div', 'badge-gallery-grid');
    for (const item of items) {
      const card = node('article', `badge-gallery-card rarity-${item.rarity || 'common'}`);
      const emblem = node('div', 'badge-gallery-emblem', signature?'':item.emoji || '🏅');
      if(signature)emblem.append(collectibleEmblem(item));
      const copy = node('div', 'badge-gallery-card-copy');
      copy.append(node('strong', '', displayName(item)), node('p', '', String(item.description || 'Achievement terbuka.')));
      const metaLine = contextLabel(item);
      if (metaLine) copy.append(node('small', '', metaLine));
      card.append(emblem, copy);
      grid.append(card);
    }
    section.append(sectionHead, grid);
    body.append(section);
  }

  dialog.append(top, body);
  overlay.append(dialog);
  document.body.append(overlay);
  document.body.classList.add('badge-gallery-open');
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  close.focus();

  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    document.removeEventListener('keydown', onKey);
    closeGallery(overlay);
  };
  document.addEventListener('keydown', onKey);
  close.addEventListener('click', () => {
    document.removeEventListener('keydown', onKey);
    closeGallery(overlay);
  });
  overlay.addEventListener('click', (event) => {
    if (event.target !== overlay) return;
    document.removeEventListener('keydown', onKey);
    closeGallery(overlay);
  });
}

function renderRack(card, badges, id) {
  stopRack(card);
  const list = card.querySelector('.badge-list');
  if (!list) return;
  card.querySelector('.badge-more')?.remove();
  card.querySelector('.badge-showcase-footer')?.remove();

  if (!badges.length) {
    card.classList.add('badge-showcase-empty');
    card.classList.remove('has-badge-spotlight');
    if(card.closest('.signature-layout')){
      const footer=node('div','badge-showcase-footer');const button=node('button','badge-view-all','Buka Trophy Room');button.type='button';button.addEventListener('click',()=>openGallery([],id));footer.append(node('span','badge-showcase-total','0 badge diperoleh'),button);card.append(footer);
    }
    return;
  }
  card.classList.remove('badge-showcase-empty');
  list.replaceChildren();

  const compact = Boolean(card.closest('.signature-layout'));
  const featured = selectFeatured(badges).slice(0,compact?1:3);
  const latest = latestKey(badges);
  featured.forEach((item) => list.append(createBadgeChip(item, { latest: badgeKey(item) === latest })));
  const featuredKeys = new Set(featured.map(badgeKey));
  const rotating = badges
    .filter((item) => !featuredKeys.has(badgeKey(item)))
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0) || Number(b.upgradedAt || 0) - Number(a.upgradedAt || 0));

  let spotlight = null;
  card.classList.toggle('has-badge-spotlight', !compact && rotating.length > 0);
  if (!compact && rotating.length) {
    spotlight = createBadgeChip(rotating[0], { spotlight: true });
    list.append(spotlight);
  }

  const footer = node('div', 'badge-showcase-footer');
  const count = node('span', 'badge-showcase-total', compact?`${badges.length} badge diperoleh`:`${badges.length} unlocked`);
  const viewAll = node('button', 'badge-view-all', compact?'Buka Trophy Room':'Lihat semua badge');
  viewAll.type = 'button';
  viewAll.addEventListener('click', () => openGallery(badges, id));
  footer.append(count, viewAll);
  card.append(footer);

  if (!spotlight || rotating.length < 2 || reduceMotion) return;
  const state = { index: 0, paused: false, timer: null };
  const advance = () => {
    if (state.paused || !card.isConnected) {
      if (!card.isConnected && state.timer) clearInterval(state.timer);
      return;
    }
    state.index = (state.index + 1) % rotating.length;
    spotlight.classList.add('is-swapping');
    setTimeout(() => {
      if (!card.isConnected) return;
      replaceSpotlight(spotlight, rotating[state.index]);
      spotlight.classList.remove('is-swapping');
    }, 160);
  };
  state.timer = setInterval(advance, 6500);
  card.addEventListener('pointerenter', () => { state.paused = true; });
  card.addEventListener('pointerleave', () => { state.paused = false; });
  card.addEventListener('focusin', () => { state.paused = true; });
  card.addEventListener('focusout', () => { state.paused = false; });
  rackState.set(card, state);
}

let scheduled = false;
async function enhance() {
  scheduled = false;
  const card = document.querySelector('.badge-card');
  const id = profileId();
  if (!card || !id || card.dataset.badgeShowcaseLoading === '1') return;
  const signature = `${id}:${document.querySelector('.xp-main')?.textContent || ''}:${document.querySelector('.hero-meta')?.textContent || ''}`;
  if (card.dataset.badgeShowcaseSignature === signature && card.dataset.badgeShowcaseReady === '1') return;
  card.dataset.badgeShowcaseLoading = '1';
  try {
    // Reuse the shared dashboard cache. Progress-changing actions invalidate that cache, so
    // newly unlocked achievements still refresh without a second forced dashboard request.
    const badges = await loadBadges(id, false);
    if (!card.isConnected || profileId() !== id) return;
    renderRack(card, badges, id);
    card.dataset.badgeShowcaseReady = '1';
    card.dataset.badgeShowcaseSignature = signature;
  } catch {
    // Keep the server-rendered badge list if the enhancement fetch fails.
  } finally {
    if (card.isConnected) card.dataset.badgeShowcaseLoading = '0';
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(enhance);
}

const observer = new MutationObserver(schedule);
observer.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('hashchange', schedule);
window.addEventListener('pageshow', schedule);
schedule();
