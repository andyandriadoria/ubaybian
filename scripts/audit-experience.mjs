import {readFileSync,statSync,existsSync} from 'node:fs';
import {dirname,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(root+p,'utf8');
export const retired=["login.css","login-polish.css","login-password.css","profile-select.css","profile-select-polish.css","profile-select-final.css","profile-select-simple.css","transition.css","transition-unified.css","robot-lab-polish.css","robot-lab-evolution.css","robot-lab-micro.css","robot-lab-state.css","robot-lab-terminal.css","practice.js","practice-polish.js","assessment-result.js","assessment-result-practice.js","session-selector.js"];
export function audit(){
 const html=read('index.html');
 const paths=[...html.matchAll(/(?:src|href)="([^"?]+\.(?:css|js))(?:\?[^"]*)?"/g)].map(m=>m[1]);
 const reachable=new Set(),missing=new Set();
 function visit(p){
  if(reachable.has(p))return;
  if(!existsSync(root+p)){missing.add(p);return;}
  reachable.add(p);
  const s=read(p),refs=[];
  if(p.endsWith('.js'))for(const m of s.matchAll(/(?:\b(?:import|export)\s+(?:[^'";]+?\s+from\s+)?|\bimport\s*\(\s*)['"](\.[^'"]+)['"]/g))refs.push(m[1]);
  if(p.endsWith('.css'))for(const m of s.matchAll(/@import\s+(?:url\(\s*)?['"]?([^'")\s;]+\.css(?:\?[^'")\s;]+)?)/g))refs.push(m[1]);
  for(const r of refs){if(!r.startsWith('.')&&r.includes(':'))continue;visit(posix.normalize(posix.join(dirname(p),r.split('?')[0])));}
 }
 paths.forEach(visit);
 return {stylesheets:paths.filter(p=>p.endsWith('.css')).length,scripts:paths.filter(p=>p.endsWith('.js')).length,rawBytes:paths.reduce((n,p)=>n+(existsSync(root+p)?statSync(root+p).size:0),0),duplicateEntrypoints:paths.filter((p,i)=>paths.indexOf(p)!==i),reachable:reachable.size,retiredReachable:retired.filter(p=>reachable.has(p)),missing:[...missing]};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){const result=audit();console.log(JSON.stringify(result,null,2));if(result.duplicateEntrypoints.length||result.retiredReachable.length||result.missing.length)process.exitCode=1;}
