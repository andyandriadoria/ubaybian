import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {arcadeReceipt,arcadeAchievement} from '../brain-games-model.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('arcade production uses family channel, current cache keys and one stylesheet',()=>{
 const version=read('version.js').match(/const VERSION = '([^']+)'/)[1], html=read('index.html'), js=read('brain-games.js');
 assert.equal(JSON.parse(read('package.json')).version,version.replace(/^(\d+\.\d+\.\d+)\.(\d+)$/,'JSON.parse(read('package.json')).version-$2'));
 assert.match(read('version.js'),/const CHANNEL = '(family|signature preview)'/);
 assert.doesNotMatch(html,/preview[-_]|DESIGN PREVIEW/);
 assert.doesNotMatch(read('public-config.js'),/preview-api|preview-only/);
 for(const name of ['brain-games.js','signature-arcade.css'])assert.equal(html.split(name+'?v='+version).length,2);
 for(const name of ['brain-games-model.js','brain-games-audio.js'])assert.ok(js.includes(name+'?v='+version),name);
 assert.doesNotMatch(html,/(?:href|src)="brain-games-(?:base|theme|cosmic|arcade|polish|lock)\./);
 assert.match(html,/memory-grid\.js\?v=/);
});
test('production receipt matches existing server contract and retry never creates a new session',()=>{
 const backend=read('backend/src/engagement.js'), js=read('brain-games.js');
 assert.match(backend,/'speed-math': Object.freeze\(\{ maxScore: 60, xpFromScore: \(score\) => score \}\)/);
 assert.match(backend,/GAME_DAILY_XP_CAP = 50/);
 assert.match(backend,/if \(row.completed_at\) return \{ gameId: row.game_id, score: Number\(row.score\), xpEarned: Number\(row.xp_earned\), alreadySaved: true \}/);
 assert.match(js,/sessionId:snapshot.sessionId,score:snapshot.score/);
 assert.match(js,/replay.disabled=!!pending/);
 assert.match(js,/if\(saving\|\|!pending\|\|!stillHere\(\)\)return/);
 assert.deepEqual(arcadeReceipt({gameId:'speed-math',score:60,xpEarned:50},64),{score:60,xpEarned:50});
 assert.deepEqual(arcadeReceipt({gameId:'speed-math',score:4,xpEarned:0,alreadySaved:true},4),{score:4,xpEarned:0});
 assert.equal(arcadeReceipt({gameId:'speed-math',score:4,xpEarned:5},4),null);
 assert.equal(arcadeAchievement({correct:4,wrong:0,combo:4,previousBest:0,savedScore:4,confirmedBest:4,xpEarned:4}).record,false);
});
test('arcade account and route guards protect countdown and active play',()=>{
 const js=read('brain-games.js');
 assert.match(js,/sessionToken\(\)===ownerToken/);
 assert.match(js,/if\(!stillHere\(\)\)\{close\(true\);return;\}step--/);
 assert.match(js,/if\(!playing\)return;if\(!stillHere\(\)\)\{close\(true\);return;\}/);
 assert.match(js,/requestController\?\.abort\(\)/);
});
