import test from 'node:test';import assert from 'node:assert/strict';
import {readingPresentation,readingSetRange} from '../stimulus-reading.js';import {normalizeQuestion} from '../quiz.js';
test('structured reading metadata keeps distinct images and full question text',()=>{
 const q=normalizeQuestion({id:'q1',type:'text',prompt:'legacy',imageUrl:'https://example.test/a.png',choices:[],readingContext:{id:'s1',title:'Read',text:'One\n\nTwo',imageUrl:'https://example.test/b.png',order:1,total:3,questionPrompt:'Part A\n\nPart B',questionImageUrl:'https://example.test/a.png'}});
 const view=readingPresentation(q);assert.equal(view.question,'Part A\n\nPart B');assert.equal(view.context.text,'One\n\nTwo');assert.notEqual(view.imageUrl,view.context.imageUrl);
});
test('historical marker is parsed without losing multi-paragraph question',()=>{
 const view=readingPresentation({prompt:'📖 Title\n\nRead this.\n\nQuestion 2 of 3\n\nPart 1\n\nPart 2'});
 assert.equal(view.context.order,2);assert.equal(view.question,'Part 1\n\nPart 2');
});
test('ambiguous old single stimulus and plain prompt stay complete',()=>{
 const prompt='📖 Title\n\nRead this.\n\nQuestion?';assert.equal(readingPresentation({prompt}).question,prompt);
 assert.equal(readingPresentation({prompt:'Standalone'}).context,null);
});
test('set navigation range matches current position and respects bounds',()=>{assert.deepEqual(readingSetRange({order:2,total:5},7,30),{start:6,end:10});assert.equal(readingSetRange({order:5,total:5},2,30),null);assert.equal(readingSetRange({order:1,total:1},2,30),null);});
