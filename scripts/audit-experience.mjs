import {readFileSync,statSync} from 'node:fs';
const html=readFileSync('index.html','utf8');
const paths=[...html.matchAll(/(?:src|href)="([^"?]+\.(?:css|js))(?:\?[^"]*)?"/g)].map(m=>m[1]);
const summary={stylesheets:paths.filter(p=>p.endsWith('.css')).length,scripts:paths.filter(p=>p.endsWith('.js')).length,rawBytes:paths.reduce((n,p)=>n+statSync(p).size,0),duplicateEntrypoints:paths.filter((p,i)=>paths.indexOf(p)!==i)};
console.log(JSON.stringify(summary,null,2));
if(summary.duplicateEntrypoints.length)process.exitCode=1;
