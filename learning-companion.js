/* Signature companion: local presentation only, never grades or generates answers. */
const messages={
 bian:{
 ready:['Baca soalnya pelan-pelan, ya.','Perhatikan setiap kata dalam soal.','Pikirkan jawabanmu sebelum memilih.'],
 final:['Satu soal lagi. Kamu bisa menyelesaikannya!'],
 correct:['Bagus! Lanjutkan usahamu.','Tepat! Kamu sudah memahami soal ini.','Hebat, satu soal selesai.'],
 wrong:['Yuk, baca pembahasannya dulu.','Tidak apa-apa. Kita belajar dari jawaban ini.','Coba pahami kenapa jawabannya berbeda.'],
 skipped:['Baca jawabannya sebelum lanjut, ya.'],
 pending:['Jawaban sedang diperiksa.'],
 error:['Jawaban belum berhasil dikirim. Coba lagi, ya.'],
 complete:['Sesi selesai! Terima kasih sudah berusaha.'],
 'result-great':['Teruskan semangat belajarmu!'],
 'result-support':['Bagus sudah menyelesaikan sesi ini. Yuk, terus belajar!'],
 perfect:['Semua jawaban tepat. Kerja bagus!'],
 assessment:['Assessment selesai. Lihat hasilmu dan pelajari bagian yang perlu dilatih.']
 },
 ubay:{
 ready:['Pahami pertanyaannya sebelum menjawab.','Perhatikan informasi penting dalam soal.','Gunakan alasan yang mendukung jawabanmu.'],
 final:['Soal terakhir. Tetap teliti sampai selesai.'],
 correct:['Tepat. Pertahankan ketelitianmu.','Jawaban benar. Lanjutkan dengan fokus.','Bagus. Pahami juga alasan di balik jawabanmu.'],
 wrong:['Cermati pembahasan dan temukan perbedaannya.','Kesalahan ini bisa menjadi bahan belajar.','Periksa kembali konsep yang digunakan.'],
 skipped:['Pahami pembahasan sebelum beralih ke soal berikutnya.'],
 pending:['Jawaban sedang diperiksa.'],
 error:['Pengiriman belum berhasil. Silakan coba kembali.'],
 complete:['Sesi selesai. Gunakan hasil ini untuk menentukan latihan berikutnya.'],
 'result-great':['Pertahankan ketelitian dan pemahamanmu.'],
 'result-support':['Gunakan hasil ini untuk menentukan latihan berikutnya.'],
 perfect:['Seluruh jawaban tepat. Pertahankan pemahamanmu.'],
 assessment:['Assessment selesai. Gunakan hasil dan pembahasan untuk evaluasi belajarmu.']
 }};
const mood={ready:'focus',final:'focus',pending:'focus',correct:'happy',wrong:'support',skipped:'support',error:'support',complete:'happy','result-great':'happy','result-support':'support',perfect:'celebrate',assessment:'happy'};
export function companionState(profile,kind='ready',index=1){
 const id=profile?.id==='bian'?'bian':'ubay',state=messages[id][kind]?kind:'ready',pool=messages[id][state];
 const name=profile?.name|| (id==='bian'?'Bian':'Ubay');
 return {kind:state,mood:mood[state],asset:'assets/companion-'+id+'-'+mood[state]+'.svg?v=0.11.4',label:state==='correct'||state==='perfect'?'Bagus, '+name+'!':state==='complete'||state==='assessment'?'Sesi selesai, '+name+'!':'Teman belajarmu',message:pool[Math.max(0,Math.floor(Number(index)||1)-1)%pool.length]};
}
function node(tag,cls,content){const n=document.createElement(tag);if(cls)n.className=cls;if(content!=null)n.textContent=content;return n;}
export function updateCompanion(root,profile,kind,index){
 const s=companionState(profile,kind,index);root.dataset.reaction=s.kind;root.dataset.mood=s.mood;
 root.querySelector('img').src=s.asset;root.querySelector('small').textContent=s.label;root.querySelector('strong').textContent=s.message;
}
export function createCompanion(profile,kind,index,extraClass=''){
 const root=node('aside','learn-companion'+(extraClass?' '+extraClass:''));const art=node('div','learn-companion-art'),img=node('img');img.alt='';img.width=66;img.height=66;
 const spark=node('span','learn-companion-spark');spark.setAttribute('aria-hidden','true');art.append(img,spark);
 const copy=node('div','learn-companion-copy');copy.append(node('small'),node('strong'));root.append(art,copy);updateCompanion(root,profile,kind,index);return root;
}
