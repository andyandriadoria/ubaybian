import test from 'node:test';import assert from 'node:assert/strict';import {reportModel,chartRows,historyGroups,historyScoreStatus,academicDetailModel} from '../signature-report.js';
test('separates temporary scores, preserves zero and excludes null',()=>{const m=reportModel({report:[{score:80,scoreStatus:'final'},{score:90,scoreStatus:'auto'},{score:0,scoreStatus:'final'},{score:null,scoreStatus:'final'}]});assert.equal(m.average,40);assert.equal(m.best,80);assert.equal(m.pending,1);assert.equal(m.rows.length,4);});
test('empty and auto-only have no final score',()=>{assert.equal(reportModel({}).average,null);assert.equal(reportModel({report:[{score:100,scoreStatus:'auto'}]}).best,null);});
test('maximum ten rows and unknown status not final',()=>{const m=reportModel({report:Array.from({length:12},()=>({score:50,scoreStatus:'pending'}))});assert.equal(m.rows.length,10);assert.equal(m.average,null);});

test('best subject and chart filters keep final and temporary separate',()=>{const m=reportModel({report:[{subjectId:'math',score:90,scoreStatus:'final'},{subjectId:'science',score:99,scoreStatus:'auto'},{subjectId:'english',score:90,scoreStatus:'final'},{score:55,scoreStatus:'pending'},{score:0,scoreStatus:'final'}]});assert.equal(m.bestRow.subjectId,'math');assert.deepEqual(chartRows(m).map(r=>r.score),[0,90,99,90]);assert.deepEqual(chartRows(m,'final').map(r=>r.score),[0,90,90]);assert.equal(reportModel({}).bestRow,null);assert.deepEqual(chartRows(reportModel({})),[]);});

test('history groups by Jakarta calendar day, newest first, with accurate limits and filters',()=>{
 const rows=[{kind:'practice',completedAt:'2026-12-03T16:30:00Z'},{kind:'assessment',completedAt:'2026-12-03T17:30:00Z'},{kind:'practice',completedAt:'2026-12-04T08:00:00Z'},{kind:'practice',completedAt:null}];
 const all=historyGroups(rows,'all',2);assert.equal(all.total,4);assert.equal(all.shown,2);assert.equal(all.groups.length,1);assert.equal(all.groups[0].label,'4 Desember 2026');assert.equal(all.groups[0].rows[0],rows[2]);assert.equal(historyGroups(rows,'assessment').total,1);assert.equal(historyGroups(rows,'practice').total,3);assert.equal(historyGroups(rows,'practice').groups.at(-1).label,'Tanggal belum tersedia');assert.deepEqual(historyGroups([]),{groups:[],total:0,shown:0});assert.equal(rows[0].completedAt,'2026-12-03T16:30:00Z');
});
test('history shows zero score, missing score and temporary status honestly',()=>{
 assert.equal(historyScoreStatus({score:0,scoreStatus:'final'}),'Nilai final');assert.equal(historyScoreStatus({score:0,scoreStatus:'auto'}),'Nilai sementara');assert.equal(historyScoreStatus({score:null,scoreStatus:'auto'}),'Nilai belum tersedia');assert.equal(historyScoreStatus({score:75,scoreStatus:'pending'}),'Status belum diketahui');assert.equal(historyGroups([{kind:'quick'},{kind:'review'}],'practice').total,1);
});

test('academic detail keeps score status and activity counts within report window',()=>{
 const m=reportModel({report:[{kind:'practice',score:80,scoreStatus:'final'},{kind:'quick',score:0,scoreStatus:'final'},{kind:'assessment',score:100,scoreStatus:'auto'},{kind:'assessment',score:null,scoreStatus:'final'},{kind:'review',score:70,scoreStatus:'pending'}],stats:{reviewTotal:128}});
 const d=academicDetailModel(m);assert.equal(d.sessions,5);assert.equal(d.practice,2);assert.equal(d.assessment,2);assert.equal(d.other,1);assert.equal(d.finals,2);assert.equal(d.temporary,1);assert.equal(d.unclassified,2);assert.equal(d.average,40);assert.equal(d.best,80);assert.equal(d.review,128);
});
test('academic detail preserves empty, zero, auto-only and maximum-ten states',()=>{
 let d=academicDetailModel(reportModel({}));assert.equal(d.sessions,0);assert.equal(d.average,null);assert.equal(d.best,null);assert.equal(d.review,null);
 d=academicDetailModel(reportModel({report:[{kind:'assessment',score:0,scoreStatus:'auto'}],stats:{reviewTotal:0}}));assert.equal(d.average,null);assert.equal(d.temporary,1);assert.equal(d.review,0);
 d=academicDetailModel(reportModel({report:Array.from({length:12},()=>({kind:'practice',score:0,scoreStatus:'final'}))}));assert.equal(d.sessions,10);assert.equal(d.practice,10);assert.equal(d.average,0);assert.equal(d.best,0);
});

test('production report tolerates missing records and never invents zero scores or review counts',()=>{
 assert.equal(reportModel(null).average,null);
 const m=reportModel({report:[null,false,{score:false},{score:' '},{score:'0',scoreStatus:'final'},{score:101},{score:-1}],stats:{reviewTotal:''}});
 assert.equal(m.rows.length,5);assert.equal(m.finals.length,1);assert.equal(m.average,0);assert.equal(m.review,null);
 for(const value of [false,-1,1.5,NaN,Infinity,' '])assert.equal(reportModel({stats:{reviewTotal:value}}).review,null);
 assert.equal(reportModel({stats:{reviewTotal:'128'}}).review,128);
});
