/* Review learning presentation. No grading, no answers, no queue mutations. */
export function reviewProgress(total,current,answered=false){
 const valid=v=>Number.isSafeInteger(Number(v))&&Number(v)>0;
 const size=valid(total)?Number(total):1,position=valid(current)?Math.min(size,Number(current)):1;
 return {total:size,current:position,done:Math.min(size,position-(answered?0:1)),phase:answered?'reflect':'answer'};
}
export function reviewInstruction(type){
 return type==='text'?'Baca dan pahami soal, lalu tulis jawabanmu.':'Pilih jawaban yang menurutmu tepat. Kamu bisa mengubah pilihan sebelum menekan Periksa jawaban.';
}
export function reviewOutcome(result){
 return result?.skipped?'Soal dilewati':result?.correct?'Berhasil memperbaiki jawaban!':'Belum tepat, mari pelajari kembali.';
}

const count=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
export function reviewRecovery(summary){
 const total=count(summary?.total),correct=count(summary?.correct),wrong=count(summary?.wrong),skipped=count(summary?.skipped);
 const valid=total!==null&&total>0&&correct!==null&&wrong!==null&&skipped!==null&&correct+wrong+skipped===total;
 const raw=summary?.score,score=(typeof raw==='number'||(typeof raw==='string'&&raw.trim()!==''))&&Number.isFinite(Number(raw))&&Number(raw)>=0&&Number(raw)<=100?Number(raw):null;
 return {total,correct:valid?correct:null,wrong:valid?wrong:null,skipped:valid?skipped:null,remaining:valid?wrong+skipped:null,score,complete:valid&&correct===total};
}
export function reviewAnswer(question,value){
 if(value==null||String(value).trim()==='')return null;
 const key=String(value),choice=question?.choices?.find(c=>String(c.id)===key);
 return {text:choice?.text?key+'. '+choice.text:key,imageUrl:choice?.imageUrl||''};
}
export function reviewQueueCount(dashboard,profileId,subjectId){
 if(!profileId||!subjectId||!dashboard|| (dashboard.profileId!=null&&dashboard.profileId!==profileId)||!Array.isArray(dashboard.subjects))return null;
 const matching=dashboard.subjects.filter(s=>s?.subjectId===subjectId);
 if(matching.length===1){const n=count(matching[0].review),total=count(dashboard.stats?.reviewTotal);return n!==null&&(total===null||n<=total)?n:null;}
 if(matching.length===0&&count(dashboard.stats?.reviewTotal)===0)return 0;
 return null;
}

// The authenticated per-profile endpoint may omit profileId; reject explicit mismatches.
export const reviewQueueStatus=n=>n===null?'unknown':n===0?'empty':'ready';
