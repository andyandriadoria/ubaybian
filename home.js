/* UbayBian Home v0.5 · small DOM enhancements for Adventure UI */
(function(){
  let scheduled=false;
  function enhance(){
    scheduled=false;
    const isHome = Boolean(document.querySelector('.home-screen'));
    document.body.classList.toggle('adventure-home', isHome);

  }
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(enhance);}
  const observer=new MutationObserver(schedule);observer.observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('hashchange',schedule);window.addEventListener('load',schedule);schedule();
})();
