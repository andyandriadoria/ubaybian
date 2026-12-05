// Profile-aware read-only loading UI. Never delays navigation to display an animation.
const ROUTES=Object.freeze({home:{title:'Home',detail:'Menyiapkan ruang belajarmu.'},report:{title:'Report',detail:'Mengambil progres belajarmu.'},robot:{title:'Robot Lab',detail:'Menyiapkan robot dan pencapaianmu.'},family:{title:'UbayBian',detail:'Memeriksa sesi keluarga.'}});
export function loadingCopy(profile,page='home'){
 const destination=ROUTES[page]||ROUTES.home;
 return {title:profile?'Sebentar, '+profile.name+'!':'Selamat datang kembali!',destination:destination.title,detail:destination.detail};
}
export async function awaitRead(read,timeout=18000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(read),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('READ_TIMEOUT')),timeout);})]);}
 finally{clearTimeout(timer);}
}
function node(tag,cls,copy){const el=document.createElement(tag);if(cls)el.className=cls;if(copy)el.textContent=copy;return el;}
function robot(profile,error){
 const img=node('img','st-robot');img.alt='';img.width=112;img.height=112;
 img.src=profile?.id==='ubay'?(error?'assets/companion-ubay-support.svg':'assets/companion-ubay-focus.svg'):profile?.id==='bian'?(error?'assets/companion-bian-support.svg':'assets/companion-bian-focus.svg'):'assets/ubaybian-signature-mark.svg';
 return img;
}
function skeleton(page){
 const grid=node('div','st-skeleton st-'+page);grid.setAttribute('aria-hidden','true');
 const block=(cls,lines)=>{const el=node('div','st-placeholder '+cls);for(let i=0;i<lines;i++)el.append(node('span','st-line'));return el;};
 if(page==='home'){grid.append(block('st-hero',2),block('st-main',4),block('st-side',3));}
 else if(page==='report'){grid.append(block('st-metric',2),block('st-metric',2),block('st-metric',2),block('st-wide',4));}
 else if(page==='robot'){grid.append(block('st-main',4),block('st-side',3));}
 return grid;
}
function mount(main,{profile,page,error=false,auth=false,onRetry}){
 const copy=loadingCopy(profile,page);
 const view=node('section','st-view');view.dataset.page=page;if(profile)view.dataset.profile=profile.id;
 if(error)view.dataset.state='error';
 const hero=node('div','st-hero-panel');const stage=node('div','st-stage');stage.setAttribute('aria-hidden','true');stage.append(robot(profile,error));
 const body=node('div','st-copy');
 const label=node('p','st-kicker',copy.destination.toUpperCase());
 const heading=node('h1','st-title',error?'Belum bisa terhubung':copy.title);
 const detail=node('p','st-detail',error?(auth?'Sesi keluarga perlu diperiksa kembali.':'Periksa koneksi internet, lalu coba lagi.'):copy.detail);
 detail.setAttribute('role','status');detail.setAttribute('aria-live','polite');
 body.append(label,heading,detail);
 if(error){const retry=node('button','st-retry',auth?'Periksa sesi':'Coba lagi');retry.type='button';retry.addEventListener('click',()=>{retry.disabled=true;onRetry?.();});body.append(retry);}
 else{const rail=node('div','st-rail');rail.setAttribute('aria-hidden','true');rail.append(node('span'));body.append(rail);}
 hero.append(stage,body);view.append(hero);
 if(profile&&!error)view.append(skeleton(page));
 document.body.classList.add('signature-loading');document.body.classList.toggle('signature-loading-family',!profile);
 if(profile)document.body.classList.add('adventure-home');
 main.replaceChildren(view);
 return {view,detail};
}
export function showSignatureLoading(main,{profile=null,page='family'}={}){
 const {view,detail}=mount(main,{profile,page});
 const timer=setTimeout(()=>{if(view.isConnected)detail.textContent='Koneksi agak lambat. Masih mencoba memuat…';},5000);
 return {dispose:()=>clearTimeout(timer)};
}
export function showSignatureError(main,{profile=null,page='family',auth=false,onRetry}={}){
 const {view}=mount(main,{profile,page,error:true,auth,onRetry});if(document.activeElement===document.body||document.activeElement===main)view.querySelector('button')?.focus({preventScroll:true});
}
export function clearSignatureLoading(main){document.body.classList.remove('signature-loading','signature-loading-family');}
export function arriveSignature(view){if(view instanceof HTMLElement)view.classList.add('st-arrive');}
