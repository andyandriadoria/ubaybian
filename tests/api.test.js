import test from 'node:test';
import assert from 'node:assert/strict';
import {clearSessionToken,createApiClient,setSessionToken} from '../api.js';
import {cleanBaseUrl} from '../config.js';

test('API URL requires HTTPS outside localhost',()=>{
 assert.equal(cleanBaseUrl('https://learn.example.com/'),'https://learn.example.com');
 assert.equal(cleanBaseUrl('http://localhost:8787/'),'http://localhost:8787');
 assert.throws(()=>cleanBaseUrl('http://example.com'),/HTTPS/);
});

test('quiz calls send bearer session and idempotency key',async()=>{
 const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 setSessionToken('family-token');
 const calls=[];
 const fakeFetch=async(url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>calls.length===1?{sessionId:'s1',progress:{current:1,total:1},question:{id:'q1',type:'text',prompt:'Hi'}}:{correct:true,sessionComplete:true,progress:{current:1,total:1}}};};
 const api=createApiClient('https://api.example.com',fakeFetch);
 await api.startQuiz({profileId:'ubay',subjectId:'math',limit:1});
 await api.submitAnswer('s1',{questionId:'q1',answer:'4',idempotencyKey:'idem-1'});
 assert.equal(calls[0].options.headers.get('Authorization'),'Bearer family-token');
 assert.equal(calls[1].options.headers.get('Idempotency-Key'),'idem-1');
 clearSessionToken();
});

test('fresh dashboard bypasses a pending pre-answer dashboard',async()=>{let calls=0,resolveOld;const api=createApiClient('https://review-fresh.example.com',async()=>{const i=++calls;if(i===1)await new Promise(r=>resolveOld=r);return {ok:true,status:200,json:async()=>({stats:{reviewTotal:i===1?8:3}})};});const old=api.dashboard('bian');const fresh=await api.dashboard('bian',{fresh:true});assert.equal(fresh.stats.reviewTotal,3);assert.equal(calls,2);resolveOld();await old;});

test('late dashboard response cannot overwrite newer fresh data',async()=>{
 let calls=0,release;const api=createApiClient('https://fresh-race.example.com',async()=>{const n=++calls;if(n===1)await new Promise(r=>release=r);return {ok:true,status:200,json:async()=>({value:n})};});
 const old=api.dashboard('ubay');assert.equal((await api.dashboard('ubay',{fresh:true})).value,2);release();await old;assert.equal((await api.dashboard('ubay')).value,2);assert.equal(calls,2);
});
test('invalidation detaches pending reads and leaves the other profile cached',async()=>{
 let calls=0,release;const api=createApiClient('https://invalidate-race.example.com',async(url)=>{const n=++calls;if(n===2)await new Promise(r=>release=r);return {ok:true,status:200,json:async()=>({value:n})};});
 await api.dashboard('bian');const old=api.dashboard('ubay');api.invalidateDashboard('ubay');assert.equal((await api.dashboard('ubay')).value,3);release();await old;assert.equal((await api.dashboard('ubay')).value,3);assert.equal((await api.dashboard('bian')).value,1);assert.equal(calls,3);
});
test('session change rejects old cache ownership and pending response writes',async()=>{
 setSessionToken('old-test-owner');let calls=0,release;const api=createApiClient('https://session-race.example.com',async()=>{const n=++calls;if(n===1)await new Promise(r=>release=r);return {ok:true,status:200,json:async()=>({value:n})};});
 try{const old=api.dashboard('ubay');setSessionToken('new-test-owner');assert.equal((await api.dashboard('ubay')).value,2);release();await assert.rejects(old,{code:'SESSION_CHANGED'});assert.equal((await api.dashboard('ubay')).value,2);assert.equal(calls,2);}finally{clearSessionToken();}
});
test('concurrent same-profile reads reuse one request',async()=>{
 let calls=0,release;const api=createApiClient('https://dedup.example.com',async()=>{calls++;await new Promise(r=>release=r);return {ok:true,status:200,json:async()=>({ok:true})};});
 const a=api.dashboard('ubay'),b=api.dashboard('ubay');assert.equal(calls,1);release();await Promise.all([a,b]);assert.equal(calls,1);
});
