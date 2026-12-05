// Independent first-paint guard; no authentication or student data access.
(()=>{
 const root=document.documentElement;
 if(!root.classList.contains('signature-booting'))return;
 let timer,observer,ready=false;
 const finish=()=>{
  if(ready)return;ready=true;clearTimeout(timer);observer?.disconnect();
  root.classList.remove('signature-booting');
 };
 const check=()=>{
  const main=document.getElementById('main');
  if(main?.childElementCount>0){finish();return;}
  const retry=document.querySelector('#signature-startup .ub-boot-retry');
  if(retry&&!retry.dataset.bound){retry.dataset.bound='1';retry.addEventListener('click',e=>{e.preventDefault();location.reload();});}
 };
 observer=new MutationObserver(check);observer.observe(root,{childList:true,subtree:true});
 timer=setTimeout(()=>{
  if(ready)return;
  const screen=document.getElementById('signature-startup');
  if(screen){screen.dataset.state='slow';const message=screen.querySelector('.ub-boot-message');if(message)message.textContent='Aplikasi belum siap. Periksa koneksi, lalu muat ulang.';}
 },18000);
 check();
})();
