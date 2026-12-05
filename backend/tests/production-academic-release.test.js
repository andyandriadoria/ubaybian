import test from 'node:test';import assert from 'node:assert/strict';
import {readProductionLaunchBaseline} from '../src/worker.js';
test('production startup verifies marker without reset or mutation',async()=>{
 const seen=[];const make=row=>({DB:{prepare(sql){seen.push(sql);return{bind(key){assert.equal(key,'production-launch-2026-09-13-v1');return{async first(){return row}}}}}}});
 assert.deepEqual(await readProductionLaunchBaseline(make({reset_at:123})),{alreadyApplied:true,ready:true,resetAt:123});
 await assert.rejects(readProductionLaunchBaseline(make(null)),/manual investigation/);
 assert.ok(seen.every(sql=>/^SELECT /.test(sql)));
});
