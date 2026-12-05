import {apiBase,backendEnabled} from './config.js';
import {ApiError,clearSessionToken,createApiClient,getSessionToken} from './api.js?v=0.17.0';

const main=document.querySelector('#main');
const switchButton=document.querySelector('#switch-profile');
const profileNav=document.querySelector('#profile-nav');
const api=backendEnabled?createApiClient(apiBase):null;
const FAMILY_USERNAME=String(globalThis.UBAYBIAN_FAMILY_USERNAME||'keluarga').trim();

function node(tag,attrs={},children=[]){
 const el=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs)){
  if(key==='class')el.className=value;
  else if(key==='text')el.textContent=value;
  else if(key==='htmlFor')el.htmlFor=value;
  else el.setAttribute(key,value);
 }
 for(const child of children)el.append(child);
 return el;
}
const text=(tag,value,cls)=>node(tag,{text:value,...(cls?{class:cls}:{})});

// Only presentation changes here; the existing API remains the authority for login.
function welcomeIcon(name){
 const paths={lock:'M6 11V7a6 6 0 0 1 12 0v4M5 11h14v10H5zM12 15v2',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',eyeOff:'M3 3l18 18M10 5a12 12 0 0 1 12 7 15 15 0 0 1-4 4M6 6a17 17 0 0 0-4 6s4 7 10 7a12 12 0 0 0 5-1',arrow:'M4 12h15m-6-6 6 6-6 6',shield:'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6',book:'M3 5h7a2 2 0 0 1 2 2v13a4 4 0 0 0-4-3H3zM21 5h-7a2 2 0 0 0-2 2v13a4 4 0 0 1 4-3h5z',play:'M8 5l12 7-12 7z',spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[name]);svg.append(p);return svg;
}
export function welcomeGreeting(hour){return hour<11?'Good morning, explorers!':hour<17?'Ready for another adventure?':'Welcome back, explorers!';}
function showLogin(message=''){
 document.body.dataset.profile='';
 document.body.classList.add('login-gateway','signature-welcome');
 if(switchButton)switchButton.hidden=true;
 if(profileNav)profileNav.hidden=true;
 const brand=document.querySelector('.signature-brand');if(brand)brand.hidden=false;
 main.replaceChildren();
 const scene=node('div',{class:'welcome-scene'});
 const hero=node('section',{class:'welcome-hero','aria-labelledby':'welcome-headline'});
 const headline=node('h2',{id:'welcome-headline'},[text('span','Small steps.'),text('span','Big adventures.','welcome-gold')]);
 const art=node('div',{class:'welcome-art','aria-hidden':'true'},[
  node('img',{src:'assets/welcome-orbit.svg?v=0.17.0',class:'welcome-orbit',alt:'',width:'600',height:'360'}),
  node('img',{src:'assets/companion-ubay-happy.svg',class:'welcome-robot welcome-ubay',alt:'',width:'240',height:'240'}),
  node('img',{src:'assets/companion-bian-happy.svg',class:'welcome-robot welcome-bian',alt:'',width:'240',height:'240'})
 ]);
 const values=node('div',{class:'welcome-values'});for(const [icon,label] of [['book','Learn'],['play','Play'],['spark','Grow']])values.append(node('span',{},[welcomeIcon(icon),text('span',label)]));
 hero.append(text('p','YOUR ADVENTURE STARTS HERE','welcome-kicker'),headline,art,values);
 const card=node('section',{class:'welcome-login','aria-labelledby':'login-title'});
 const mark=node('div',{class:'welcome-lock'},[welcomeIcon('lock')]);
 const greeting=text('p',welcomeGreeting(new Date().getHours()),'welcome-greeting');
 const title=node('h1',{id:'login-title',text:'Halo, Ubay & Bian!'});
 const intro=text('p','Siap untuk petualangan baru hari ini?','welcome-intro');
 const form=node('form',{class:'welcome-form'});
 const passwordLabel=node('label',{htmlFor:'family-password',text:'Password keluarga'});
 const password=node('input',{id:'family-password',name:'password',type:'password',autocomplete:'current-password',required:'true',maxlength:'200',placeholder:'Masukkan password keluarga','aria-describedby':'login-status'});
 const toggle=node('button',{type:'button',class:'welcome-eye','aria-label':'Tampilkan password','aria-pressed':'false'},[welcomeIcon('eye')]);
 const wrap=node('div',{class:'welcome-input'},[welcomeIcon('lock'),password,toggle]);
 const status=node('p',{id:'login-status',class:'welcome-status',role:'status','aria-live':'polite',text:message});
 const submitLabel=text('span',"Let's Go!");
 const submit=node('button',{type:'submit',class:'welcome-submit'},[submitLabel,welcomeIcon('arrow')]);
 form.append(passwordLabel,wrap,submit,status);
 const privacy=node('p',{class:'welcome-private'},[welcomeIcon('shield'),text('span','Our private learning space')]);
 card.append(mark,greeting,title,intro,form,privacy);scene.append(hero,card);main.append(scene);
 let busy=false;
 function mask(){password.type='password';toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-label','Tampilkan password');toggle.replaceChildren(welcomeIcon('eye'));}
 toggle.addEventListener('click',()=>{if(busy)return;if(password.type==='text'){mask();return;}password.type='text';toggle.setAttribute('aria-pressed','true');toggle.setAttribute('aria-label','Sembunyikan password');toggle.replaceChildren(welcomeIcon('eyeOff'));});
 password.addEventListener('input',()=>{password.removeAttribute('aria-invalid');status.textContent='';});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;busy=true;mask();password.readOnly=true;toggle.disabled=true;submit.disabled=true;form.setAttribute('aria-busy','true');scene.dataset.state='loading';submitLabel.textContent='Memeriksa…';status.textContent='';
  try{await api.login({username:FAMILY_USERNAME,password:password.value});password.value='';scene.dataset.state='success';submitLabel.textContent='Selamat datang!';art.querySelector('.welcome-ubay').src='assets/companion-ubay-celebrate.svg';art.querySelector('.welcome-bian').src='assets/companion-bian-celebrate.svg';location.reload();}
  catch(error){busy=false;delete scene.dataset.state;password.readOnly=false;toggle.disabled=false;submit.disabled=false;form.removeAttribute('aria-busy');submitLabel.textContent="Let's Go!";status.textContent=error instanceof ApiError?error.message:'Login belum berhasil. Coba lagi.';if(error instanceof ApiError&&error.status===401)password.setAttribute('aria-invalid','true');password.focus({preventScroll:true});}
 });
}
function installLogout(family){
 document.body.classList.remove('login-gateway','signature-welcome');
 const topbar=document.querySelector('.topbar');
 const old=document.querySelector('#logout-family');if(old)old.remove();
 const logout=node('button',{id:'logout-family',class:'quiet family-logout',type:'button',text:'Keluar'});
 logout.title=`Keluar dari ${family?.displayName||'akun keluarga'}`;
 logout.addEventListener('click',async()=>{logout.disabled=true;try{await api.logout();}catch{clearSessionToken();}location.hash='';location.reload();});
 topbar.append(logout);
}

document.addEventListener('click',(event)=>{
 const trigger=event.target.closest('#nav-home,.brand,.result-actions .secondary');
 if(!trigger||!document.querySelector('.result-panel'))return;
 const profileId=document.body.dataset.profile;
 if(!profileId)return;
 queueMicrotask(()=>{if(document.querySelector('.result-panel'))location.hash=`/${profileId}/home/`;});
});

async function start(){
 if(!backendEnabled){await import('./app.js?v=0.17.0');return;}
 if(!getSessionToken()){showLogin();return;}
 try{const account=await api.me();installLogout(account.family);await import('./app.js?v=0.17.0');}
 catch(error){clearSessionToken();showLogin(error instanceof ApiError&&error.status===401?'Sesi sudah berakhir. Silakan masuk lagi.':'Tidak dapat memverifikasi sesi keluarga.');}
}

start();
