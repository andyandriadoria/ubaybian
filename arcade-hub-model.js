const count=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
export const ARCADE_GAMES=Object.freeze([
 {id:'speed-math',name:'Speed Math Reactor',skill:'SPEED & ACCURACY',description:'Taklukkan hitung cepat dalam 60 detik.',accent:'cyan',icon:'flame',max:60,available:true},
 {id:'memory-matrix',name:'Memory Matrix',skill:'FOCUS & MEMORY',description:'Ingat pola cahaya dan nyalakan kembali.',accent:'violet',icon:'memory',max:5,available:true},
 {id:'sequence-reactor',name:'Sequence Reactor',skill:'Urutan & suara',accent:'amber',icon:'flame',available:false},
 {id:'robot-memory-match',name:'Robot Memory Match',skill:'Pengenalan objek',accent:'emerald',icon:'memory',available:false},
 {id:'memory-pathfinder',name:'Memory Pathfinder',skill:'Logika spasial',accent:'blue',icon:'flag',available:false},
 {id:'visual-detective',name:'Visual Detective',skill:'Observasi & ketelitian',accent:'rose',icon:'brain',available:false}
].map(Object.freeze));
export function hubStatus(data){
 const xp=count(data?.dailyXp),cap=count(data?.dailyXpCap),valid=xp!==null&&cap!==null&&cap>0&&xp<=cap;
 const records=Object.fromEntries(ARCADE_GAMES.filter(g=>g.available).map(g=>{const b=count(data?.games?.[g.id]?.best);return [g.id,b!==null&&b<=g.max?b:null];}));
 return {xp:valid?xp:null,cap:valid?cap:null,percent:valid?Math.round(xp/cap*100):null,records};
}
