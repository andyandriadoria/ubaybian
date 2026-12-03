// Reusable accessible Signature choice menu. Options are text, never HTML.
let menuSerial=0;
export function createChoiceMenu({label,options,value,onChange}){
 const root=document.createElement('div');root.className='sig-choice-menu';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='sig-button sig-button-secondary sig-choice-trigger';trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
 const caption=document.createElement('span'),chevron=document.createElement('span');chevron.textContent='⌄';chevron.setAttribute('aria-hidden','true');trigger.append(caption,chevron);
 const menu=document.createElement('div');menu.className='sig-choice-options';menu.id='signature-choice-'+(++menuSerial);menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label',label);trigger.setAttribute('aria-controls',menu.id);
 let selected=options.some(o=>o.value===value)?value:options[0]?.value;
 const buttons=options.map(option=>{
  const button=document.createElement('button');button.type='button';button.className='sig-choice-option';button.setAttribute('role','menuitemradio');button.tabIndex=-1;
  const icon=document.createElement('span');icon.className='sig-choice-icon';icon.textContent=option.icon||'•';icon.setAttribute('aria-hidden','true');
  const copy=document.createElement('span');copy.className='sig-choice-copy';const title=document.createElement('strong');title.textContent=option.label;copy.append(title);
  if(option.description){const desc=document.createElement('small');desc.textContent=option.description;copy.append(desc);}
  const check=document.createElement('span');check.className='sig-choice-check';check.textContent='✓';check.setAttribute('aria-hidden','true');
  button.append(icon,copy,check);button.addEventListener('click',()=>{setValue(option.value);close(true);});menu.append(button);return button;
 });
 function sync(){const option=options.find(o=>o.value===selected);caption.textContent=option?.label||label;trigger.setAttribute('aria-label',label+': '+caption.textContent);buttons.forEach((b,i)=>b.setAttribute('aria-checked',String(options[i].value===selected)));}
 function setValue(next){if(!options.some(o=>o.value===next))return;const changed=selected!==next;selected=next;sync();if(changed)onChange?.(next);}
 function close(restore=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore&&trigger.isConnected)trigger.focus();}
 function open(index=options.findIndex(o=>o.value===selected)){menu.hidden=false;trigger.setAttribute('aria-expanded','true');buttons[Math.max(0,index)]?.focus();}
 trigger.addEventListener('click',()=>menu.hidden?open():close(true));
 trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open(e.key==='ArrowUp'?buttons.length-1:0);}});
 menu.addEventListener('keydown',e=>{
  const i=buttons.indexOf(document.activeElement);let next=null;
  if(e.key==='ArrowDown')next=(i+1)%buttons.length;
  if(e.key==='ArrowUp')next=(i+buttons.length-1)%buttons.length;
  if(e.key==='Home')next=0;if(e.key==='End')next=buttons.length-1;
  if(next!==null){e.preventDefault();buttons[next]?.focus();}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
  if(e.key==='Tab'){close(true);}
 });
 root.addEventListener('focusout',e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))close();});
 root.append(trigger,menu);sync();
 return {element:root,trigger,menu,get value(){return selected;},setValue,close,get expanded(){return !menu.hidden;}};
}
