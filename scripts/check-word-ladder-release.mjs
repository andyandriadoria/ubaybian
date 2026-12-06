import {readFileSync} from 'node:fs';
const dataset=JSON.parse(readFileSync(new URL('../data/word-ladder/editorial-reviewed-preview.json',import.meta.url),'utf8'));
const blockers=[];
if(dataset.status!=='production-reviewed')blockers.push('Dictionary remains editorial preview, not production-reviewed.');
// Deliberately fail closed until independent evidence and backend/device test implementation exist.
// Replacing a metadata flag alone must not bypass these gates.
blockers.push('Pinned source cross-validation, licensing, and independent all-senses/age review not completed.');
blockers.push('Server-owned puzzle sessions, atomic shared XP award, and cross-device persistence not implemented.');
blockers.push('Full CI, staging database security checks and real device validation not confirmed.');
console.error('WORD LADDER PRODUCTION RELEASE BLOCKED:\n- '+blockers.join('\n- '));
process.exitCode=1;
