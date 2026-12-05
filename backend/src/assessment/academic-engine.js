import { HttpError } from '../http.js';
import { shuffleQuestions, randomizeChoicePositions, questionForSnapshot } from '../questions.js';

export const ASSESSMENT_SIZE = 30;
export const ACADEMIC_STRATEGY = 'balanced-random-30-v2';
const DIFFICULTIES = ['mudah', 'sedang', 'sulit'];
const DURATIONS = Object.freeze({
  ubay: Object.freeze({ english:120, math:120, science:120, 'bahasa-indonesia':90, pancasila:90, pai:90, informatika:90, 'global-citizenship':90 }),
  bian: Object.freeze({ english:90, math:90, science:60, 'bahasa-indonesia':90, pancasila:90, paibp:60 }),
});

export function academicPolicy(profile, subjectId, now = Date.now()) {
  const grade = Number(profile?.grade);
  const durationMinutes = DURATIONS[profile?.slug]?.[subjectId];
  if (!durationMinutes || !Number.isInteger(grade) || grade < 1 || grade > 12) {
    throw new HttpError(422, 'ASSESSMENT_POLICY_INVALID', 'Profil, grade, atau pelajaran Assessment belum tersedia.');
  }
  // Indonesian school-year convention: July–June, Jakarta time; no grade promotion is inferred.
  const date = new Date(now + 7 * 3600000);
  const year = date.getUTCFullYear() - (date.getUTCMonth() < 6 ? 1 : 0);
  return { grade, durationMinutes, academicYear: year + '/' + (year + 1),
    difficultyTargets: grade <= 6 ? [15,12,3] : [9,15,6] };
}

function blockKey(q) { return q.stimulusId ? 'stimulus:' + q.stimulusId : 'question:' + q.id; }
function difficultyIndex(q) { return DIFFICULTIES.indexOf(String(q.difficulty || '').trim().toLowerCase()); }
function category(q) { return String(q.topic || '').trim().replace(/\s+/g,' ').toLowerCase() || '(unspecified)'; }
function type(q) { return String(q.type || 'unknown'); }
function visual(q) { return Boolean(q.imageUrl || q.stimulus?.imageUrl || q.choices?.some(c => c.imageUrl)); }
function vectorKey(v) { return v.join(','); }

// Assessment publication is atomic across the original Sheet set, not only
// its currently published subset. Other learning modes retain their rules.
export function validateAssessmentStimulusPublication(rows, available) {
  const activeSets = new Set(available.map(q=>q.stimulusId).filter(Boolean));
  const incomplete = new Set();
  for (const row of rows.slice(1)) {
    const id = String(row?.[19] ?? '').trim();
    const status = String(row?.[17] ?? '').trim().toLowerCase();
    if (activeSets.has(id) && !['aktif','published'].includes(status)) incomplete.add(id);
  }
  if (incomplete.size) throw new HttpError(422,'EXAM_STIMULUS_PARTIAL_PUBLICATION',
    'Status soal dalam satu Stimulus ID harus semuanya Aktif/Published atau semuanya nonaktif: '+[...incomplete].slice(0,5).join(', '));
}

function makeBlocks(available) {
  const map = new Map(), ids = new Set();
  for (const q of available) {
    if (!q.id || ids.has(q.id) || difficultyIndex(q) < 0) throw new HttpError(422,'INVALID_PUBLISHED_BANK','ID atau tingkat kesulitan soal tidak valid.');
    ids.add(q.id);
    const key = blockKey(q);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(q);
  }
  return [...map.values()].map(rows => {
    const questions = [...rows].sort((a,b)=>(a.stimulusOrder || 0)-(b.stimulusOrder || 0));
    if (questions[0].stimulusId && questions.some((q,i)=>Number(q.stimulusOrder)!==i+1)) {
      throw new HttpError(422,'STIMULUS_ORDER_INVALID','Urutan Dalam Set harus dimulai dari 1, berurutan, dan tidak duplikat: '+questions[0].stimulusId);
    }
    const v = [0,0,0];
    for (const q of questions) v[difficultyIndex(q)]++;
    return { questions, size: questions.length, v, key: vectorKey(v) };
  });
}

// Bounded subset-sum over (total, easy, hard). Each stimulus is atomic.
// First predecessor is immutable; descending totals prevent using a block twice.
function closestDifficulty(blocks, target) {
  const N = ASSESSMENT_SIZE, stride = N + 1;
  const encode = (n,e,h) => (n*stride+e)*stride+h;
  const levels = Array.from({length:N+1},()=>new Map());
  levels[0].set(0,null);
  const exact = encode(N,target[0],target[2]);
  for (const block of shuffleQuestions(blocks)) {
    if (block.size > N) continue;
    for (let n=N-block.size;n>=0;n--) {
      for (const code of levels[n].keys()) {
        const e = Math.floor(code/stride)%stride, h = code%stride;
        const next = encode(n+block.size,e+block.v[0],h+block.v[2]);
        const dest = levels[n+block.size];
        if (!dest.has(next)) dest.set(next,{prev:code,level:n,block});
      }
    }
    if (levels[N].has(exact)) break;
  }
  if (!levels[N].size) throw new HttpError(422,'EXAM_STIMULUS_INCOMPLETE','Assessment tidak dapat merakit tepat 30 soal tanpa memecah set stimulus. Periksa status dan jumlah soal aktif.');
  let best = Infinity, bestEasy = Infinity, candidates = [];
  for (const code of levels[N].keys()) {
    const e = Math.floor(code/stride)%stride, h=code%stride, m=N-e-h;
    const distance = Math.abs(e-target[0])+Math.abs(m-target[1])+Math.abs(h-target[2]);
    // Equal-distance fallback preserves the easy quota before absorbing missing
    // difficulty into medium (e.g. when hard items are unavailable).
    const easyGap=Math.abs(e-target[0]);
    if (distance < best || (distance===best && easyGap<bestEasy)) {best=distance;bestEasy=easyGap;candidates=[code];}
    else if (distance===best && easyGap===bestEasy) candidates.push(code);
  }
  let code=shuffleQuestions(candidates)[0], level=N;
  const chosen=[];
  while (level>0) {
    const item=levels[level].get(code);
    chosen.push(item.block);code=item.prev;level=item.level;
  }
  return chosen;
}

function distribution(rows) {
  const topics=new Map(),types=new Map();
  let images=0,stimuli=0;
  for (const q of rows) {
    const t=category(q), k=type(q);
    topics.set(t,(topics.get(t)||0)+1);types.set(k,(types.get(k)||0)+1);
    images+=Number(visual(q));stimuli+=Number(Boolean(q.stimulusId));
  }
  return {topics,types,images,stimuli};
}

function balanceScore(rows, pool, poolSize) {
  const sample=distribution(rows), ratio=ASSESSMENT_SIZE/poolSize;
  let score=0;
  for(const [k,n] of pool.topics) {
    const expected=n*ratio, actual=sample.topics.get(k)||0;
    score+=2*Math.abs(actual-expected);
    if(expected>=1 && actual===0) score+=3;
  }
  for(const [k,n] of pool.types) score+=1.5*Math.abs((sample.types.get(k)||0)-n*ratio);
  score+=Math.abs(sample.images-pool.images*ratio);
  score+=Math.abs(sample.stimuli-pool.stimuli*ratio);
  return score;
}

// Improve proportional topic/type/visual coverage without changing the optimal
// difficulty vector or splitting blocks. Bounded randomized search, not hard quotas.
function improveCoverage(chosen, blocks, available) {
  const pool=distribution(available), chosenSet=new Set(chosen), byVector=new Map();
  for(const block of blocks) {
    if(!byVector.has(block.key)) byVector.set(block.key,[]);
    byVector.get(block.key).push(block);
  }
  // A per-session soft exploration preference reduces permanent exclusion
  // of low-frequency topics/questions without changing hard constraints.
  const priority=new Map(shuffleQuestions(available).map((q,i)=>[q.id,3*i/Math.max(1,available.length-1)]));
  const objective=rows=>balanceScore(rows,pool,available.length)+rows.reduce((s,q)=>s+priority.get(q.id),0);
  let score=objective(chosen.flatMap(b=>b.questions));
  for(let pass=0;pass<4;pass++) {
    let changed=false;
    for(const index of shuffleQuestions(chosen.map((_,i)=>i))) {
      const original=chosen[index];
      const alternatives=shuffleQuestions(byVector.get(original.key).filter(b=>!chosenSet.has(b))).slice(0,12);
      let winner=original,best=score;
      for(const alternative of alternatives) {
        chosen[index]=alternative;
        const candidate=objective(chosen.flatMap(b=>b.questions));
        if(candidate<best-1e-9){winner=alternative;best=candidate;}
      }
      chosen[index]=winner;
      if(winner!==original){chosenSet.delete(original);chosenSet.add(winner);score=best;changed=true;}
    }
    if(!changed)break;
  }
  return chosen;
}

export function balancedAssessment(available, difficultyTargets) {
  if(available.length<ASSESSMENT_SIZE)throw new HttpError(422,'EXAM_BANK_INCOMPLETE','Assessment membutuhkan 30 soal Aktif/Published. Saat ini tersedia '+available.length+' soal.');
  const blocks=makeBlocks(available);
  const chosen=improveCoverage(closestDifficulty(blocks,difficultyTargets),blocks,available);
  const ordered=shuffleQuestions(chosen).flatMap(block=>block.questions.map((q,i)=>q.stimulus
    ? {...q,stimulus:{...q.stimulus,order:i+1,total:block.size}} : q));
  return randomizeChoicePositions(ordered).map(questionForSnapshot);
}
