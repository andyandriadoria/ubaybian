import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSESSMENT_DEFINITIONS,
  assessmentDefinitionForBlueprint,
  publicAssessmentDefinition,
  resolveAssessmentDefinition,
} from '../src/assessment/registry.js';
import { selectionAdapterIds } from '../src/assessment/selectors.js';

test('registry contains every current Ubay and Bian Assessment exactly once', () => {
  assert.equal(ASSESSMENT_DEFINITIONS.length, 21);
  assert.equal(new Set(ASSESSMENT_DEFINITIONS.map((item) => item.id)).size, 21);
  assert.equal(new Set(ASSESSMENT_DEFINITIONS.map((item) => item.blueprintId)).size, 21);
  assert.equal(ASSESSMENT_DEFINITIONS.filter((item) => item.profileSlug === 'bian').length, 10);
  assert.equal(ASSESSMENT_DEFINITIONS.filter((item) => item.profileSlug === 'ubay').length, 11);
});

test('registry resolves current Assessment without subject-specific branching in exam service', () => {
  const science = resolveAssessmentDefinition({ profileSlug: 'bian', grade: 2 }, 'science');
  assert.equal(science.definition.id, 'bian-g2-2026-2027-s1-midterm-science');
  assert.equal(science.blueprint.id, 'bian-science-mid-s1-2026');
  assert.equal(science.definition.selectionStrategy.type, 'topic-difficulty-type-quota');

  const math = resolveAssessmentDefinition(
    { profileSlug: 'ubay', grade: 7, academicYear: '2026/2027', semester: 1, assessmentType: 'midterm' },
    'math',
    'ubay-g7-2026-2027-s1-midterm-math',
  );
  assert.equal(math.definition.blueprintId, 'ubay-math-mid-s1-2026');
  assert.equal(math.definition.grade, 7);
});

test('academic context prevents a previous-grade definition from being selected', () => {
  assert.throws(
    () => resolveAssessmentDefinition({ profileSlug: 'bian', grade: 3 }, 'science'),
    (error) => error?.code === 'ASSESSMENT_NOT_FOUND',
  );
});

test('every definition points to a registered selector adapter', () => {
  const adapters = new Set(selectionAdapterIds());
  for (const definition of ASSESSMENT_DEFINITIONS) {
    assert.ok(adapters.has(definition.selectionStrategy.adapter), `${definition.id} adapter is registered`);
  }
});

test('public academic context can be inferred from immutable blueprint id', () => {
  const definition = assessmentDefinitionForBlueprint('bian-paibp-mid-s1-2026');
  const context = publicAssessmentDefinition(definition);
  assert.deepEqual(context, {
    id: 'bian-g2-2026-2027-s1-midterm-paibp',
    profile: 'bian',
    grade: 2,
    academicYear: '2026/2027',
    semester: 1,
    assessmentType: 'midterm',
    subjectId: 'paibp',
    blueprintId: 'bian-paibp-mid-s1-2026',
    blueprintVersion: 1,
    selectionStrategy: 'validated-variant',
    status: 'active',
  });
});

test('Science final resolves explicitly without changing default Midterm', () => {
  const final = resolveAssessmentDefinition('bian', 'science', 'bian-science-final-s1-2026');
  assert.equal(final.definition.assessmentType, 'final');
  assert.equal(final.blueprint.targetQuestions, 44);
  assert.equal(resolveAssessmentDefinition('bian', 'science').definition.assessmentType, 'midterm');
});

test('Ubay Science Final is explicit and keeps both children midterms unchanged', () => {
  const final = resolveAssessmentDefinition('ubay','science','ubay-science-final-s1-2026');
  assert.equal(final.definition.assessmentType,'final');
  assert.equal(final.definition.grade,7);
  assert.equal(final.blueprint.durationMinutes,120);
  assert.equal(final.blueprint.targetQuestions,30);
  assert.equal(resolveAssessmentDefinition('ubay','science').definition.assessmentType,'midterm');
  assert.equal(resolveAssessmentDefinition('bian','science','bian-science-final-s1-2026').blueprint.targetQuestions,44);
  assert.throws(() => resolveAssessmentDefinition('bian','science','ubay-science-final-s1-2026'));
});

test('Bian Bahasa Indonesia Final is explicit and Midterm remains default', () => {
  const f = resolveAssessmentDefinition('bian','bahasa-indonesia','bian-bahasa-indonesia-final-s1-2026');
  assert.equal(f.definition.assessmentType,'final');
  assert.equal(f.blueprint.targetQuestions,30);
  assert.equal(resolveAssessmentDefinition('bian','bahasa-indonesia').blueprint.targetQuestions,34);
  assert.throws(()=>resolveAssessmentDefinition('ubay','bahasa-indonesia','bian-bahasa-indonesia-final-s1-2026'));
});

test('Bian Pancasila Final is explicit and remains isolated from both Midterms',()=>{
  const f=resolveAssessmentDefinition('bian','pancasila','bian-pancasila-final-s1-2026');
  assert.equal(f.definition.assessmentType,'final');
  assert.equal(f.blueprint.targetQuestions,30);
  assert.equal(f.blueprint.durationMinutes,60);
  assert.equal(resolveAssessmentDefinition('bian','pancasila').blueprint.targetQuestions,26);
  assert.throws(()=>resolveAssessmentDefinition('ubay','pancasila','bian-pancasila-final-s1-2026'));
});

test('Bian PAIBP Final resolves explicitly and keeps Midterm unchanged',()=>{
  const f=resolveAssessmentDefinition('bian','paibp','bian-paibp-final-s1-2026');
  assert.equal(f.definition.assessmentType,'final');
  assert.equal(f.blueprint.targetQuestions,30);
  assert.equal(f.blueprint.durationMinutes,60);
  assert.equal(resolveAssessmentDefinition('bian','paibp').blueprint.targetQuestions,17);
  assert.throws(()=>resolveAssessmentDefinition('ubay','paibp','bian-paibp-final-s1-2026'));
});

test('Ubay Pancasila Final is explicit and isolated from Bian and Midterm', () => {
  const f = resolveAssessmentDefinition('ubay','pancasila','ubay-pancasila-final-s1-2026');
  assert.equal(f.definition.grade,7);
  assert.equal(f.definition.assessmentType,'final');
  assert.equal(f.blueprint.durationMinutes,90);
  assert.equal(f.blueprint.targetQuestions,30);
  assert.equal(resolveAssessmentDefinition('ubay','pancasila').definition.assessmentType,'midterm');
  assert.equal(resolveAssessmentDefinition('bian','pancasila','bian-pancasila-final-s1-2026').blueprint.durationMinutes,60);
  assert.throws(()=>resolveAssessmentDefinition('bian','pancasila','ubay-pancasila-final-s1-2026'));
});

test('Ubay Informatika Final is explicit and preserves the Midterm', () => {
  const f=resolveAssessmentDefinition('ubay','informatika','ubay-informatika-final-s1-2026');
  assert.equal(f.definition.grade,7);
  assert.equal(f.definition.assessmentType,'final');
  assert.equal(f.blueprint.durationMinutes,90);
  assert.equal(f.blueprint.targetQuestions,30);
  assert.equal(resolveAssessmentDefinition('ubay','informatika').definition.assessmentType,'midterm');
  assert.throws(()=>resolveAssessmentDefinition('bian','informatika','ubay-informatika-final-s1-2026'));
});
