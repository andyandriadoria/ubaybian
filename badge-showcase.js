import { apiBase, backendEnabled } from './config.js';
import { createApiClient } from './api.js?v=0.6.2';

const api = backendEnabled ? createApiClient(apiBase) : null;
const cache = new Map();
const rackState = new WeakMap();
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

/* A shared collectible emblem language: category determines symbol and palette;
   actual names, rarity, tier and unlock records are never changed. */
function collectibleEmblem(item) {
  const ns='http://www.w3.org/2000/svg';
  const palettes={
    consistency:['#a96a21','#ffe2a2','<path d="M24 10c6 7 0 10 4 13 3-2 4-5 4-5 8 11 2 18-8 18-12 0-14-11-7-18 0 5 3 7 3 7 5-4 2-9 4-15Z"/>'],
    practice:['#316ba4','#d0e9ff','<path d="m24 12 4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1Z"/>'],
    mastery:['#7354a8','#e9deff','<path d="M17 12h14v13c0 7-14 7-14 0Z M22 30h4v6h6v3H16v-3h6Z"/><path d="M17 16h-6v5q0 7 6 7m14-12h6v5q0 7-6 7" fill="none" stroke="currentColor" stroke-width="3"/>'],
    growth:['#357e68','#cdefe3','<path d="M23 37V24C12 27 10 18 11 13q12 0 14 10 2-9 13-11c1 10-5 15-12 15v10Z"/>'],
    assessment:['#967021','#fff0b4','<rect x="15" y="12" width="18" height="26" rx="3"/><path d="m19 25 3 3 7-9" fill="none" stroke="#fff0b4" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>']
  };
  const [ink,paper,symbol]=palettes[item?.category]||palettes.growth;
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 48 54');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.innerHTML='<path d="m13 35-3 18 14-6 14 6-3-18" fill="'+ink+'" opacity=".75"/><path d="m24 1 9 5 9 2 2 9 4 8-5 8-2 9-9 2-8 5-8-5-9-2-2-9-5-8 4-8 2-9 9-2Z" fill="'+ink+'"/><path d="m24 5 8 4 7 2 2 7 3 7-4 7-2 7-7 1-7 5-7-5-7-1-2-7-4-7 3-7 2-7 7-2Z" fill="'+paper+'"/><circle cx="24" cy="25" r="16" fill="none" stroke="'+ink+'" opacity=".35"/><g fill="'+ink+'" color="'+ink+'">'+symbol+'</g>';
  // Rarity is an outer metal finish; category remains the center symbol.
  const rarity=item?.rarity;
  const metal={common:'#899bad',uncommon:'#47947e',rare:'#8661ba',legendary:'#bc8528'}[rarity];
  if(metal){
    const ring=document.createElementNS(ns,'path');
    ring.setAttribute('d','m24 2 9 5 8 2 2 8 4 8-5 8-2 8-8 2-8 5-8-5-8-2-2-8-5-8 4-8 2-8 8-2Z');
    ring.setAttribute('fill','none');ring.setAttribute('stroke',metal);ring.setAttribute('stroke-width','2.1');svg.append(ring);
    if(rarity==='rare'||rarity==='legendary'){
      const glint=document.createElementNS(ns,'path');glint.setAttribute('d','M8 17l2-6 7-2m14 33 7-2 2-6');glint.setAttribute('fill','none');glint.setAttribute('stroke','#fff');glint.setAttribute('stroke-width','1.5');glint.setAttribute('stroke-linecap','round');svg.append(glint);
    }
    if(rarity==='legendary'){
      const crown=document.createElementNS(ns,'path');crown.setAttribute('d','m17 6 3-4 4 4 4-4 3 4');crown.setAttribute('stroke','#e9b94e');crown.setAttribute('stroke-width','2');crown.setAttribute('fill','none');svg.append(crown);
    }
  }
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

// Signature Trophy Room: a native modal, with a single scrollable collection surface.
function openTrophyRoom(badges,id) {
  const previous=document.querySelector('.signature-trophy');
  if(previous?.open)previous.close();
  previous?.remove();
  const opener=document.activeElement;
  const modal=node('dialog','signature-trophy');
  modal.setAttribute('aria-labelledby','trophy-title');
  const close=node('button','trophy-close','×');close.type='button';close.setAttribute('aria-label','Tutup Trophy Room');
  const hero=node('header','trophy-hero');
  const heroText=node('div','trophy-hero-copy');
  const name=id==='ubay'?'Ubay':id==='bian'?'Bian':'';
  const title=node('h2','','Trophy Room');title.id='trophy-title';
  heroText.append(node('span','trophy-kicker','UBAYBIAN / ACHIEVEMENTS'),title,node('p','',name?'Koleksi pencapaian '+name+'. Setiap langkah belajar berarti.':'Koleksi pencapaian belajar.'));
  const art=node('div','trophy-hero-art');art.append(collectibleEmblem({category:'mastery',rarity:'legendary'}));
  hero.append(heroText,art,close);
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
  controls.append(filters,count);
  const body=node('div','trophy-body');
  const grid=node('div','trophy-grid');
  const detail=node('section','trophy-detail');detail.hidden=true;
  body.append(grid,detail);
  modal.append(hero,metrics,controls,body);
  let selected='all',lastCard=null;
  const filterButtons=new Map();
  function rarity(item){return Object.hasOwn(RARITY_LABEL,item?.rarity)?item.rarity:'unknown';}
  function rarityText(item){return RARITY_LABEL[rarity(item)]||(item?.rarity?String(item.rarity):'');}
  function showGrid(){
    detail.hidden=true;grid.hidden=false;controls.hidden=false;
    if(lastCard?.isConnected)lastCard.focus();else filterButtons.get(selected)?.focus();
  }
  function showDetail(item,card){
    lastCard=card;grid.hidden=true;controls.hidden=true;detail.hidden=false;detail.replaceChildren();
    const back=node('button','trophy-back','← Kembali ke koleksi');back.type='button';back.addEventListener('click',showGrid);
    const panel=node('div','trophy-detail-panel rarity-'+rarity(item));
    const emblem=node('div','trophy-detail-art');emblem.append(collectibleEmblem(item));
    const copy=node('div','trophy-detail-copy');
    copy.append(node('span','trophy-card-category',categoryName(item.category||'other')));
    const label=rarityText(item);if(label)copy.append(node('span','trophy-rarity',label));
    copy.append(node('h3','',displayName(item)),node('p','',String(item.description||'Badge telah diperoleh.')));
    const context=contextLabel(item);if(context)copy.append(node('p','trophy-context',context));
    panel.append(emblem,copy);detail.append(back,panel);body.scrollTop=0;back.focus();
  }
  function render(){
    grid.replaceChildren();detail.hidden=true;grid.hidden=false;controls.hidden=false;
    const items=selected==='all'?badges:badges.filter(b=>(b.category||'other')===selected);
    count.textContent=items.length+' badge';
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
  modal.addEventListener('cancel',e=>{if(!detail.hidden){e.preventDefault();showGrid();}});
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
  const close = node('button', 'badge-gallery-close', '×');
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
