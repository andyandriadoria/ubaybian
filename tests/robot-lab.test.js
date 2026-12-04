import test from 'node:test';
import assert from 'node:assert/strict';
import {robotModel,ROBOT_LEVELS} from '../robot-lab.js';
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
