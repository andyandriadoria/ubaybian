import { readFileSync } from 'node:fs';
import { auditDictionary } from '../word-dictionary.js';
const input=process.argv[2] ? readFileSync(process.argv[2],'utf8') : readFileSync(new URL('../data/word-ladder/editorial-seed.json',import.meta.url),'utf8');
const data=JSON.parse(input);
const report=auditDictionary(Array.isArray(data)?data:data.records);
console.log(JSON.stringify(report,null,2));
if(!report.valid)process.exitCode=1;
