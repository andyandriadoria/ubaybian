import { HttpError } from '../http.js';
import { selectExamQuestions } from '../exam-blueprints.js';
import { selectUbayInformatikaFinalQuestions } from '../ubay-informatika-final-assessment.js';
import { selectUbayPancasilaFinalQuestions } from '../ubay-pancasila-final-assessment.js';
import { selectUbayScienceFinalQuestions } from '../ubay-science-final-assessment.js';
import { selectBianMathQuestions } from '../bian-math-assessment.js';
import { selectBianScienceFinalQuestions } from '../bian-science-final-assessment.js';
import { selectBianScienceQuestions } from '../bian-science-assessment.js';
import { selectBianBahasaIndonesiaFinalQuestions } from '../bian-bahasa-indonesia-final-assessment.js';
import { selectBianBahasaIndonesiaQuestions } from '../bian-bahasa-indonesia-assessment.js';
import { selectBianPancasilaFinalQuestions } from '../bian-pancasila-final-assessment.js';
import { selectBianPancasilaQuestions } from '../bian-pancasila-assessment.js';
import { selectBianPaibpFinalQuestions } from '../bian-paibp-final-assessment.js';
import { selectBianPaibpQuestions } from '../bian-paibp-assessment.js';

const SELECTOR_ADAPTERS = Object.freeze({
  'legacy-exam-blueprints-v1': selectExamQuestions,
  'bian-math-v1': selectBianMathQuestions,
  'ubay-informatika-final-v1': selectUbayInformatikaFinalQuestions,
  'ubay-pancasila-final-v1': selectUbayPancasilaFinalQuestions,
  'ubay-science-final-v1': selectUbayScienceFinalQuestions,
  'bian-science-final-v1': selectBianScienceFinalQuestions,
  'bian-science-v1': selectBianScienceQuestions,
  'bian-bahasa-indonesia-final-v1': selectBianBahasaIndonesiaFinalQuestions,
  'bian-bahasa-indonesia-v1': selectBianBahasaIndonesiaQuestions,
  'bian-pancasila-final-v1': selectBianPancasilaFinalQuestions,
  'bian-pancasila-v1': selectBianPancasilaQuestions,
  'bian-paibp-v1': selectBianPaibpQuestions,
  'bian-paibp-final-v1': selectBianPaibpFinalQuestions,
});

export function selectionAdapterIds() {
  return Object.keys(SELECTOR_ADAPTERS);
}

export function selectAssessmentQuestions(questions, definition, blueprint) {
  // Bian Math keeps the historical blueprint id for compatibility, but the
  // worksheet-based 2026 bank is organised as three validated parallel forms.
  if (definition?.profileSlug === 'bian' && definition?.subjectId === 'math') {
    return selectBianMathQuestions(questions);
  }

  const adapterId = String(definition?.selectionStrategy?.adapter || '').trim();
  const selector = SELECTOR_ADAPTERS[adapterId];
  if (!selector) {
    throw new HttpError(
      500,
      'ASSESSMENT_SELECTOR_INVALID',
      `Selection strategy Assessment tidak memiliki adapter yang terdaftar: ${adapterId || 'unknown'}.`,
    );
  }
  return selector(questions, blueprint);
}
