import {signatureIcon} from './signature-icons.js?v=0.11.4';
/* Home-only shell polish. Reuse the original profile/logout controls and handlers. */
(function(){
  let scheduled=false;
  function syncProfileMenu(isHome){
    const topbar=document.querySelector('.topbar');
    if(!topbar)return;
    let menu=topbar.querySelector('.home-profile-menu');
    const switcher=document.getElementById('switch-profile');
    const logout=document.getElementById('logout-family');
    if(!isHome){
      if(menu){
        if(switcher && menu.contains(switcher))topbar.append(switcher);
        if(logout && menu.contains(logout))topbar.append(logout);
        menu.remove();
      }
      return;
    }
    if(!menu){
      menu=document.createElement('details');
      menu.className='home-profile-menu';
      const summary=document.createElement('summary');
      summary.setAttribute('aria-label','Menu profil');
      const ns='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('fill','none');
      svg.setAttribute('stroke','currentColor');
      svg.setAttribute('stroke-width','1.8');
      svg.setAttribute('aria-hidden','true');
      const circle=document.createElementNS(ns,'circle');
      circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','9');
      const person=document.createElementNS(ns,'path');
      person.setAttribute('d','M8 18a4 4 0 0 1 8 0 M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0');
      svg.append(circle,person);summary.append(svg,document.createTextNode(' Profil'));
      const options=document.createElement('div');options.className='home-profile-options';
      menu.append(summary,options);topbar.append(menu);
      menu.addEventListener('click',event=>{if(event.target.closest('button'))menu.open=false;});
    }
    const options=menu.querySelector('.home-profile-options');
    if(switcher && switcher.parentElement!==options)options.append(switcher);
    if(logout && logout.parentElement!==options)options.append(logout);
  }
  function enhance(){
    scheduled=false;
    const isHome=Boolean(document.querySelector('.home-screen,.signature-report,.signature-robot,.arcade-hub,.st-view[data-profile]'))||(document.body.classList.contains('signature-loading')&&!document.body.classList.contains('signature-loading-family'));
    document.body.classList.toggle('adventure-home',isHome);
    syncProfileMenu(isHome);
    const brand=document.querySelector('.signature-brand');
    if(brand)brand.hidden=!(isHome||document.body.classList.contains('signature-loading')||document.body.classList.contains('signature-welcome')||document.body.classList.contains('signature-profile'));
    for(const [id,label,original,icon] of [['nav-home','Home','🏠 Home','home'],['nav-report','Report','📊 Report','report'],['nav-robot','Robot Lab','🤖 Robot Lab','robot']]){
      const button=document.getElementById(id);
      if(!button)continue;
      if(isHome && !button.querySelector('svg')){
        const span=document.createElement('span');span.textContent=label;
        button.replaceChildren(signatureIcon(icon),span);
      }else if(!isHome && button.querySelector('svg'))button.textContent=original;
    }
    const summary=document.querySelector('.home-profile-menu summary');
    if(isHome && summary){
      const profile=document.body.dataset.profile;
      const name=profile==='bian'?'Bian':profile==='ubay'?'Ubay':'Profil';
      if(summary.dataset.signatureProfile!==profile){
        const avatar=document.createElement('img');
        avatar.src=profile==='bian'?'assets/bian-cosmic-scout.svg':'assets/ubay-cosmic-spider-bot.svg';
        avatar.alt='';const label=document.createElement('span');label.textContent=name;
        summary.replaceChildren(avatar,label,signatureIcon('chevron-down'));
        summary.dataset.signatureProfile=profile;
      }
    }
  }
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(enhance);}
  document.addEventListener('click',event=>{
    const rewards=document.querySelector('.home-rewards[open]');
    if(rewards&&!rewards.contains(event.target))rewards.open=false;
    const menu=document.querySelector('.home-profile-menu[open]');
    if(menu && !menu.contains(event.target))menu.open=false;
  });
  document.addEventListener('keydown',event=>{
    const menu=document.querySelector('.home-profile-menu[open]');
    if(menu && event.key==='Escape'){menu.open=false;menu.querySelector('summary')?.focus();}
    const rewards=document.querySelector('.home-rewards[open]');
    if(rewards&&event.key==='Escape'){rewards.open=false;rewards.querySelector('summary')?.focus();}
  });
  const observer=new MutationObserver(schedule);observer.observe(document.querySelector('#main'),{childList:true});observer.observe(document.querySelector('.topbar'),{childList:true});observer.observe(document.body,{attributes:true,attributeFilter:['data-profile']});
  window.addEventListener('hashchange',schedule);window.addEventListener('load',schedule);schedule();
})();
