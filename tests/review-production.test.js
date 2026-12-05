import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewModel,REVIEW_LIMIT} from '../review-modal.js';
import {reviewQueueCount,reviewRecovery} from '../review-learning.js';
import {findProfile} from '../profiles.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('family production wiring uses current release modules and no demo scripts',()=>{
 const version=read('version.js').match(/const VERSION = '([^']+)'/)[1],html=read('index.html');
 assert.match(read('version.js'),/const CHANNEL = '(family|signature preview)'/);
 assert.equal(JSON.parse(read('package.json')).version,version.replace(/^(\d+\.\d+\.\d+)\.(\d+)$/,'JSON.parse(read('package.json')).version-$2'));
 assert.doesNotMatch(html,/preview[-_]|DESIGN PREVIEW|demo evolusi/i);
 assert.doesNotMatch(read('public-config.js'),/preview-api|preview-only/i);
 assert.doesNotMatch(html,/<script[^>]+src="review-modal\.js/);
 for(const name of ['review-modal.css','signature-learning.css','extras.js','bootstrap.js','badge-showcase.js'])assert.ok(html.includes(name+'?v='+version),name);
 for(const file of ['app.js','extras.js','assessment.js','bootstrap.js','badge-showcase.js']){
  const src=read(file);
  for(const m of src.matchAll(/(?:api|review-learning|review-modal|assessment|badge-showcase|robot-lab|app)\.js\?v=([\d.]+)/g))assert.equal(m[1],version,file+' '+m[0]);
 }
 assert.ok(read('extras.js').includes('review-modal.js?v='+version));
 assert.ok(read('app.js').includes('review-learning.js?v='+version));
});
test('review production queue respects profile isolation and five-question cap',()=>{
 assert.equal(REVIEW_LIMIT,5);
 const ubay=findProfile('ubay'),bian=findProfile('bian');
 const d={subjects:[{subjectId:'english',review:7},{subjectId:'math',review:1}],stats:{reviewTotal:8}};
 const a=reviewModel(ubay,d);
 assert.equal(a.total,8);assert.equal(a.items.find(x=>x.id==='english').limit,5);
 assert.equal(a.items.find(x=>x.id==='math').limit,1);
 assert.equal(reviewModel(bian,{...d,profileId:'ubay'}).available,false);
 assert.equal(reviewQueueCount(d,'ubay','english'),7);
 assert.equal(reviewQueueCount({...d,profileId:'bian'},'ubay','english'),null);
 assert.equal(reviewQueueCount({subjects:[],stats:{reviewTotal:0}},'ubay','english'),0);
 assert.equal(reviewQueueCount({subjects:[]},'ubay','english'),null);
 assert.match(read('app.js'),/subjectId:d\.subjectId,limit:5,mode:'review'/);
 assert.match(read('backend/src/quiz-service.js'),/reviewQuestionIds\(env, familyId, profile\.id, subjectId\)/);
 assert.match(read('backend/src/review-queue.js'),/filter\(\(row\) => row\.correct !== 1\)/);
});
test('review completion never conflates session recovery with remaining subject queue',()=>{
 const result=reviewRecovery({total:5,correct:5,wrong:0,skipped:0,score:100});
 assert.equal(result.complete,true);
 assert.equal(reviewQueueCount({subjects:[{subjectId:'math',review:8}],stats:{reviewTotal:8}},'bian','math'),8);
 assert.equal(reviewRecovery({total:5,correct:5}).correct,null);
});
