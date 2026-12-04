// Reusable accessible Signature choice menu. Options are text, never HTML.
import {signatureIcon} from './signature-icons.js?v=0.11.5.1';
let menuSerial=0;
export function controlIcon(name,cls='sig-icon'){
 const svg=signatureIcon(name);svg.setAttribute('class',cls);svg.setAttribute('width','20');svg.setAttribute('height','20');svg.dataset.icon=name;return svg;
}
export function setActionContent(button,label,icon,{trailing=false,well=false}={}){
 const copy=document.createElement('span');copy.className='sig-action-label';copy.textContent=label;
 const mark=controlIcon(icon);
 let visual=mark;
 if(well){visual=document.createElement('span');visual.className='sig-icon-well';visual.append(mark);}
 button.replaceChildren(...(trailing?[copy,visual]:[visual,copy]));
}
export function setNavigationContent(button,destination){
 const well=document.createElement('span');well.className='sig-nav-well';well.append(controlIcon('chevron-left'));
 const copy=document.createElement('span');copy.className='sig-nav-copy';
 const small=document.createElement('small');small.textContent='Kembali ke';
 const strong=document.createElement('strong');strong.textContent=destination;copy.append(small,strong);
 button.replaceChildren(well,copy);button.setAttribute('aria-label','Kembali ke '+destination);
}
export function createChoiceMenu({label,options,value,onChange}){
 const root=document.createElement('div');root.className='sig-choice-menu';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='sig-button sig-button-secondary sig-choice-trigger';trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
 const caption=document.createElement('span');trigger.append(controlIcon('sort','sig-icon sig-sort-mark'),caption,controlIcon('chevron-down','sig-icon sig-choice-chevron'));
 const menu=document.createElement('div');menu.className='sig-choice-options';menu.id='signature-choice-'+(++menuSerial);menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label',label);trigger.setAttribute('aria-controls',menu.id);
 let selected=options.some(o=>o.value===value)?value:options[0]?.value;
 const buttons=options.map(option=>{
  const button=document.createElement('button');button.type='button';button.className='sig-choice-option';button.setAttribute('role','menuitemradio');button.tabIndex=-1;
  const icon=controlIcon(option.icon||'sort','sig-icon sig-choice-icon');
  const copy=document.createElement('span');copy.className='sig-choice-copy';const title=document.createElement('strong');title.textContent=option.label;copy.append(title);
  if(option.description){const desc=document.createElement('small');desc.textContent=option.description;copy.append(desc);}
  const check=controlIcon('tick','sig-icon sig-choice-check');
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
