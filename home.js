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
    const isHome=Boolean(document.querySelector('.home-screen'));
    document.body.classList.toggle('adventure-home',isHome);
    syncProfileMenu(isHome);
  }
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(enhance);}
  document.addEventListener('click',event=>{
    const menu=document.querySelector('.home-profile-menu[open]');
    if(menu && !menu.contains(event.target))menu.open=false;
  });
  document.addEventListener('keydown',event=>{
    const menu=document.querySelector('.home-profile-menu[open]');
    if(menu && event.key==='Escape'){menu.open=false;menu.querySelector('summary')?.focus();}
  });
  const observer=new MutationObserver(schedule);observer.observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('hashchange',schedule);window.addEventListener('load',schedule);schedule();
})();
