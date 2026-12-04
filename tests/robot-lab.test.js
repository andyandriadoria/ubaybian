import test from 'node:test';
import assert from 'node:assert/strict';
import {robotModel,ROBOT_LEVELS,levelUp,evolutionDetail,intervalProgress} from '../robot-lab.js';
test('six existing XP thresholds and correct transitions',()=>{
 assert.deepEqual(ROBOT_LEVELS.map(l=>l.minXp),[0,100,300,700,1500,3000]);
 for(const l of ROBOT_LEVELS){const m=robotModel({xp:l.minXp});assert.equal(m.current.level,l.level);assert.equal(m.levels.filter(x=>x.state==='active').length,1);assert.equal(m.levels.filter(x=>x.state==='unlocked').length,l.level-1);assert.equal(m.progress,l.level===6?100:0);}
});
test('progress uses current level interval; XP can exceed highest level',()=>{
 const m=robotModel({xp:200,level:{level:2},totalSessions:8,perfectSessions:2});assert.equal(m.remaining,100);assert.equal(m.progress,50);assert.equal(m.sessions,8);assert.equal(m.perfect,2);
 const max=robotModel({xp:3947,level:{level:6,nextXp:null,progressPercent:100}});assert.equal(max.max,true);assert.equal(max.next,null);assert.equal(max.remaining,null);assert.equal(max.progress,100);assert.equal(max.levels.filter(l=>l.state==='locked').length,0);
});
test('missing data does not invent XP or level; zero is valid',()=>{
 const m=robotModel(null);assert.equal(m.xp,null);assert.equal(m.current,null);assert.equal(m.progress,null);assert.equal(m.sessions,null);assert.equal(m.levels.every(l=>l.state==='unknown'),true);
 assert.equal(robotModel({xp:0,totalSessions:0}).current.level,1);assert.equal(robotModel({xp:0,totalSessions:0}).sessions,0);assert.equal(robotModel({xp:' ',perfectSessions:false}).perfect,null);assert.equal(robotModel({xp:-5}).xp,null);
});
test('server level remains authoritative',()=>{const m=robotModel({xp:95,level:{level:2}});assert.equal(m.current.level,2);assert.equal(m.levels[1].state,'active');assert.equal(m.progress,0);});

test('only the immediate next evolution gets the next state',()=>{for(const level of ROBOT_LEVELS){const m=robotModel({xp:level.minXp});const next=m.levels.filter(l=>l.state==='next');assert.equal(next.length,level.level===6?0:1);if(next.length)assert.equal(next[0].level,level.level+1);assert.equal(m.levels.filter(l=>l.state==='locked').length,Math.max(0,5-level.level));}assert.equal(robotModel({xp:2450}).remaining,550);});

test('detail progress uses the target interval and respects ownership',()=>{const m=robotModel({xp:2450,level:{level:5}});const d=evolutionDetail(m,6);assert.equal(d.progress,63);assert.equal(d.remaining,550);assert.equal(d.start,1500);assert.equal(d.owned,false);assert.equal(evolutionDetail(m,4).progress,100);assert.equal(evolutionDetail(robotModel({xp:100}),6).progress,0);assert.equal(evolutionDetail(robotModel(null),6).progress,null);assert.equal(evolutionDetail(m,7),null);});
test('celebration requires a confirmed server transition and XP threshold',()=>{const before={xp:1490,level:{level:4}},after={xp:1530,level:{level:5}};assert.equal(levelUp(before,after).to.level,5);assert.equal(levelUp(before,before),null);assert.equal(levelUp(null,after),null);assert.equal(levelUp({xp:1490},after),null);assert.equal(levelUp(before,{xp:1499,level:{level:5}}),null);assert.equal(levelUp(after,before),null);assert.equal(levelUp({xp:2990,level:{level:5}},{xp:3010,level:{level:6}}).to.level,6);assert.equal(levelUp({xp:3000,level:{level:6}},{xp:4000,level:{level:6}}),null);assert.equal(levelUp({xp:90,level:{level:1}},{xp:710,level:{level:4}}).to.level,4);});

test('unfinished evolution never rounds to 100 or claims a confirmed unlock',()=>{assert.equal(intervalProgress(2999,1500,3000),99);const a=robotModel({xp:2999,level:{level:5}});assert.equal(a.progress,99);assert.equal(evolutionDetail(a,6).progress,99);assert.equal(a.awaitingConfirmation,false);const b=robotModel({xp:3000,level:{level:5}});assert.equal(b.progress,99);assert.equal(b.awaitingConfirmation,true);assert.equal(evolutionDetail(b,6).owned,false);assert.equal(evolutionDetail(b,6).awaitingConfirmation,true);assert.equal(robotModel({level:{level:5,progressPercent:100}}).progress,99);assert.equal(robotModel({level:{progressPercent:50}}).progress,null);assert.equal(robotModel({xp:3000,level:{level:6}}).progress,100);});
test('celebration rejects a malformed previous level snapshot',()=>{assert.equal(levelUp({xp:10,level:{level:5}},{xp:3010,level:{level:6}}),null);});
