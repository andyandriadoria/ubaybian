import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {ROBOT_LEVELS,robotModel,levelUp} from '../robot-lab.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('Robot Lab evolution matches existing backend thresholds and names',()=>{
 const backend=read('backend/src/progress.js');
 const levels=[...backend.matchAll(/\{ level: (\d+), minXp: (\d+), title: '([^']+)'/g)].map(m=>({level:Number(m[1]),minXp:Number(m[2]),title:m[3]}));
 assert.deepEqual(ROBOT_LEVELS.map(({level,minXp,title})=>({level,minXp,title})),levels);
});
test('family release contains all six original robot illustrations and production-only configuration',()=>{
 const html=read('index.html'),js=read('robot-lab.js'),config=read('public-config.js');
 const artwork=[...js.matchAll(/'(assets\/robot-[a-z]+\.svg)\?v=[^']+'/g)].map(m=>m[1]);
 assert.equal(new Set(artwork).size,6);
 for(const path of artwork){assert.match(read(path),/<svg\b/);assert.match(read(path),/<\/svg>/);}
 assert.doesNotMatch(html,/preview-api|preview-robot-qa|preview-learning|preview-assessment|preview-notice|preview-celebrate|demo evolusi/i);
 assert.doesNotMatch(config,/preview-api|preview-only/);
 assert.match(html,/src="public-config\.js\?/);
 for(const name of ['brain-games.js','memory-grid.js','parent-access.js','learning-audit.js','review-modal.css'])assert.ok(html.includes(name),name);
 assert.match(read('extras.js'),/import \{openSignatureRewardShop\} from '\.\/reward-shop\.js\?v=/);
 assert.doesNotMatch(html,/<script[^>]+src="robot-lab(?:-polish|-evolution|-micro|-state|-terminal)?\.js/);
});
test('release references use one current module version and retain family channel',()=>{
 const version=read('version.js').match(/const VERSION = '([^']+)'/)[1];
 const pkg=JSON.parse(read('package.json'));
 assert.equal(pkg.version,version.replace(/^(\d+\.\d+\.\d+)\.(\d+)$/,'$1-$2'));
 assert.match(read('version.js'),/const CHANNEL = '(family|signature preview)'/);
 const files=['app.js','assessment.js','badge-showcase.js','bootstrap.js','index.html'];
 for(const file of files){const source=read(file);for(const m of source.matchAll(/(?:robot-lab|assessment|badge-showcase|bootstrap|app|version)\.js\?v=(\d+\.\d+\.\d+(?:\.\d+)?)/g))assert.equal(m[1],version,file+' '+m[0]);}
});
test('existing max-level users are not celebrated again and pending XP is never ownership',()=>{
 const old={xp:3947,level:{level:6}},after={xp:4050,level:{level:6}};
 assert.equal(robotModel(old).levels.every(l=>l.state==='active'||l.state==='unlocked'),true);
 assert.equal(levelUp(old,after),null);
 assert.equal(robotModel({xp:3000,level:{level:5}}).awaitingConfirmation,true);
});
