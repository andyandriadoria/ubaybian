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
