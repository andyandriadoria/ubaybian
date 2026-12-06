// Science image reliability: preserve choice IDs, normalize placeholder labels.
const localAssets={'🧱':'brick','🪨':'rock','🏜️':'desert','🐧':'penguin'};
const officialFolders={brick:'Brick',rock:'Rock',desert:'Desert',penguin:'Penguin'};
const localBase='assets/science/bian/fluent-3d/';
function candidates(raw){
 const value=String(raw||'').trim(); if(!value)return [];
 let u;try{u=new URL(value,document.baseURI)}catch{return [value]}
 const list=[];let key='';
 if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/shuding/fluentui-emoji-unicode/assets/')){
  const file=u.pathname.split('/').pop();
  try{key=decodeURIComponent(file).replace(/_3d\.png$/,'')}catch{}
  const name=localAssets[key];
  if(name)list.push(new URL(localBase+name+'.png',document.baseURI).href);
  list.push(value,'https://raw.githubusercontent.com/shuding/fluentui-emoji-unicode/main/assets/'+file);
  if(name)list.push('https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/'+officialFolders[name]+'/3D/'+name+'_3d.png');
 }else if(u.pathname.includes('/'+localBase)){
  const name=u.pathname.split('/').pop().replace(/\.png$/,'');
  list.push(value);
  if(officialFolders[name])list.push('https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/'+officialFolders[name]+'/3D/'+name+'_3d.png');
 }else list.push(value);
 return [...new Set(list)];
}
export function pictureChoiceText(choice){
 const text=String(choice?.text||'').trim();
 return choice?.imageUrl&&/^picture\s+[A-D]$/i.test(text)?'':text;
}
export function isPictureQuestion(q){return q?.type==='image-choice'||(Array.isArray(q?.choices)&&q.choices.length>0&&q.choices.every(c=>Boolean(c.imageUrl)));}
export function reliableQuestionImage(img,raw){
 const urls=candidates(raw);if(!urls.length)return img;let next=0;
 function retry(){next++;if(next<urls.length){img.src=urls[next];return;}img.alt='Gambar belum tersedia';img.dataset.imageUnavailable='true';}
 img.addEventListener('error',retry);img.src=urls[0];return img;
}
