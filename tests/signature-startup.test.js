import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('first-paint signature startup is present before legacy CSS and independent of bootstrap',()=>{
 const html=read('index.html');assert.match(html,/<html lang="id" class="signature-booting">/);
 assert.ok(html.indexOf('id="signature-first-paint"')<html.indexOf('href="base.css'));
 assert.ok(html.indexOf('id="signature-startup"')<html.indexOf('class="shell"'));
 assert.match(html,/html\.signature-booting body>\.shell\{visibility:hidden!important/);
 assert.match(html,/<script async src="startup\.js\?v=/);assert.match(html,/prefers-reduced-motion:reduce/);
});
function harness(){
 let callback,timeout,removed=false,disconnected=false,cleared=false;
 const main={childElementCount:0},message={textContent:'Menyiapkan ruang belajar…'},screen={dataset:{},querySelector:()=>message};
 const root={classList:{contains:()=>!removed,remove:()=>{removed=true;}}};
 runInNewContext(read('startup.js'),{document:{documentElement:root,getElementById:id=>id==='main'?main:screen,querySelector:()=>null},MutationObserver:class{constructor(fn){callback=fn;}observe(){}disconnect(){disconnected=true;}},setTimeout:fn=>{timeout=fn;return 1;},clearTimeout:()=>{cleared=true;}});
 return {main,message,screen,change:()=>callback(),slow:()=>timeout(),state:()=>({removed,disconnected,cleared})};
}
test('guard never reveals blank legacy shell and hands off on first rendered content',()=>{const h=harness();h.change();assert.equal(h.state().removed,false);h.main.childElementCount=1;h.change();assert.deepEqual(h.state(),{removed:true,disconnected:true,cleared:true});});
test('startup failure stays on signature screen with recovery copy',()=>{const h=harness();h.slow();assert.equal(h.state().removed,false);assert.equal(h.screen.dataset.state,'slow');assert.match(h.message.textContent,/muat ulang/);});
