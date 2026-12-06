import test from 'node:test';
import assert from 'node:assert/strict';
import {freePlayCall,freePlayStatus} from '../arcade-free-play.js';
test('all games award zero XP and isolate local records',async()=>{for(const gameId of ['speed-math','memory-grid','memory-matrix']){const s=await freePlayCall('bian','start',{gameId});await assert.rejects(freePlayCall('ubay','finish',{sessionId:s.sessionId,score:3}));const r=await freePlayCall('bian','finish',{sessionId:s.sessionId,score:3});assert.equal(r.xpEarned,0);assert.equal(r.games[gameId].best,3);assert.deepEqual(await freePlayCall('bian','finish',{sessionId:s.sessionId,score:5}),r);assert.equal(freePlayStatus('ubay').games[gameId].best,0);}});
