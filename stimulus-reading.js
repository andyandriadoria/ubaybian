// Shared reading presentation for Assessment, Quick Practice, Practice and Review.
export function readingPresentation(q){
 const c=q?.readingContext;
 if(c)return {context:c,question:c.questionPrompt,imageUrl:c.questionImageUrl||''};
 const prompt=String(q?.prompt||''),imageUrl=q?.imageUrl||'';
 const parts=prompt.split('\n\n');
 if(parts.length<2||!parts[0].startsWith('📖 '))return {context:null,question:prompt,imageUrl};
 const title=parts.shift().slice(3).trim();
 const marker=parts.findIndex(p=>/^Question \d+ of \d+$/.test(p.trim()));
 if(marker>=0){
   const match=parts[marker].trim().match(/^Question (\d+) of (\d+)$/);
   const question=parts.slice(marker+1).join('\n\n');
   if(question)return {context:{id:'',title,text:parts.slice(0,marker).join('\n\n'),imageUrl:'',order:Number(match[1]),total:Number(match[2])},question,imageUrl};
 }
 // Historical single-item snapshots did not include a delimiter. Keep all
 // paragraphs visible rather than guessing which part is the question.
 return {context:null,question:prompt,imageUrl};
}
function make(tag,cls,content){
 const n=document.createElement(tag);if(cls)n.className=cls;if(content!=null)n.textContent=content;return n;
}
export function createReadingPanel(context){
 const panel=make('section','sig-reading-panel');panel.setAttribute('aria-label','Bacaan atau stimulus soal');
 const head=make('div','sig-reading-header');
 const label=make('span','sig-reading-kicker',context.text?'READ & THINK':'LOOK & THINK');
 const progress=make('span','sig-reading-counter',context.total>1?'Soal '+context.order+' dari '+context.total:'Stimulus soal');
 head.append(label,progress);panel.append(head);
 if(context.title)panel.append(make('h3','sig-reading-title',context.title));
 if(context.total>1){
   const track=make('div','sig-reading-track');track.setAttribute('aria-hidden','true');
   for(let i=1;i<=Math.min(context.total,30);i++){const dot=make('span',i===context.order?'current':i<context.order?'previous':'');track.append(dot);}
   panel.append(track);
 }
 if(context.text)panel.append(make('div','sig-reading-body',context.text));
 if(context.imageUrl){
   const img=make('img','sig-reading-image');img.src=context.imageUrl;img.alt=context.title||'Gambar stimulus';img.referrerPolicy='no-referrer';panel.append(img);
 }
 return panel;
}

export function readingSetRange(context,current,total){
 const order=Number(context?.order),size=Number(context?.total),position=Number(current),count=Number(total);
 if(![order,size,position,count].every(Number.isInteger)||order<1||size<2||order>size)return null;
 const start=position-order+1,end=start+size-1;
 return start>=1&&end<=count?{start,end}:null;
}
