import test from 'node:test';import assert from 'node:assert/strict';
import {questionForSnapshot,publicQuestion,readReadingContext} from '../src/questions.js';
test('structured snapshot preserves both images, multi-paragraph prompt and private answer',()=>{
 const q={id:'q1',type:'text',difficulty:'Mudah',prompt:'First part.\n\nSecond part.',imageUrl:'https://example.test/question.png',choices:[],answerKey:'secret',stimulus:{id:'s1',title:'Read',text:'Paragraph one.\n\nParagraph two.',imageUrl:'https://example.test/stimulus.png',order:2,total:5}};
 const snapshot=questionForSnapshot(q);
 const restored={...snapshot,readingContext:readReadingContext(JSON.stringify(snapshot.readingContext))};
 const out=publicQuestion(restored);
 assert.equal(out.readingContext.questionPrompt,q.prompt);assert.equal(out.readingContext.text,q.stimulus.text);
 assert.equal(out.readingContext.questionImageUrl,q.imageUrl);assert.equal(out.readingContext.imageUrl,q.stimulus.imageUrl);
 assert.equal(out.readingContext.order,2);assert.equal(out.readingContext.total,5);assert.equal('answerKey' in out,false);
 assert.match(out.prompt,/Question 2 of 5/);assert.equal(readReadingContext('malformed'),null);
});
