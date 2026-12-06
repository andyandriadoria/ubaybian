import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {startExam,getExamQuestion,saveExamAnswer} from '../src/exam-service.js';
import {startQuiz,submitAnswer} from '../src/quiz-service.js';

test('isolated SQLite sessions persist both stimulus images and progress across Assessment and Practice',async()=>{
 const db=new DatabaseSync(':memory:');
 const originalFetch=globalThis.fetch;
 try{
   for(const filename of ['0001_initial.sql','0003_exam_simulation.sql','0004_assessment_context.sql','0008_stimulus_snapshot.sql'])db.exec(readFileSync(new URL('../migrations/'+filename,import.meta.url),'utf8'));
   db.exec("INSERT INTO family_accounts VALUES(1,'fixture','Fixture','salt','hash',1,0); INSERT INTO profiles VALUES(1,1,'bian','Fixture',2,'Primary');");
   const adapter={
     prepare(sql){const statement=db.prepare(sql);const bind=(...args)=>({async first(){return statement.get(...args)||null},async all(){return{results:statement.all(...args)}},async run(){const r=statement.run(...args);return{meta:{changes:Number(r.changes)}}}});return{...bind(),bind}},
     async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
   };
   const rows=[Array(21).fill('')],stimuli=[Array(8).fill('')];
   for(let group=0;group<6;group++){
     const sid='set-'+group;
     stimuli.push([sid,'ENGLISH','1 - Mid','Fixture passage','First paragraph.\n\nSecond paragraph.','https://example.test/stimulus.png','Aktif','']);
     for(let order=1;order<=5;order++){const row=Array(21).fill('');row[0]=sid+'-'+order;row[1]='Reading';row[2]='1 - Mid';row[3]='Isian';row[4]='Question part A.\n\nPart B.';row[5]='https://example.test/question.png';row[14]='yes';row[16]='Mudah';row[17]='Aktif';row[19]=sid;row[20]=String(order);rows.push(row);}
   }
   globalThis.fetch=async(_url,init)=>{const req=JSON.parse(init.body);assert.equal(req.profileSlug,'bian');return Response.json({ok:true,values:req.sheetName==='STIMULUS'?stimuli:rows});};
   const env={DB:adapter,APPS_SCRIPT_SECRET:'fixture-only',APPS_SCRIPT_URL:'https://fixture.example.test'};
   const profile={id:1,slug:'bian',grade:2};
   const exam=await startExam(env,1,profile,'english');
   assert.equal(exam.progress.total,30);assert.equal(exam.question.readingContext.order,1);
   assert.equal(exam.question.readingContext.total,5);assert.equal(exam.question.readingContext.imageUrl,'https://example.test/stimulus.png');
   assert.equal(exam.question.readingContext.questionImageUrl,'https://example.test/question.png');
   assert.equal(exam.question.readingContext.questionPrompt,'Question part A.\n\nPart B.');
   const second=await getExamQuestion(env,1,exam.sessionId,1);
   assert.equal(second.question.readingContext.id,exam.question.readingContext.id);assert.equal(second.question.readingContext.order,2);
   await saveExamAnswer(env,1,exam.sessionId,{questionId:second.question.id,answer:'yes'});
   assert.equal((await getExamQuestion(env,1,exam.sessionId,1)).savedAnswer,'yes');
   const practice=await startQuiz(env,1,profile,'english',5);
   assert.equal(practice.progress.total,5);assert.equal(practice.question.readingContext.order,1);
   const result=await submitAnswer(env,1,practice.sessionId,{questionId:practice.question.id,answer:'yes'},'fixture-idempotency');
   assert.equal(result.correct,true);assert.equal(result.nextQuestion.readingContext.order,2);
   assert.equal(result.nextQuestion.readingContext.id,practice.question.readingContext.id);
   assert.equal(result.nextQuestion.readingContext.imageUrl,'https://example.test/stimulus.png');assert.equal('answerKey' in result.nextQuestion,false);
   assert.equal(db.prepare('SELECT COUNT(*) AS n FROM exam_session_questions WHERE stimulus_json IS NOT NULL').get().n,30);
   assert.equal(db.prepare('SELECT COUNT(*) AS n FROM quiz_session_questions WHERE stimulus_json IS NOT NULL').get().n,5);
 }finally{globalThis.fetch=originalFetch;db.close();}
});
