import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js');
const chooser=app.slice(app.indexOf('function showProfiles(){'),app.indexOf('function badgeList('));
test('profile selection has one native interactive card per profile and no separate CTA or arrow',()=>{
 assert.match(chooser,/for\(const profile of profiles\)/);
 assert.equal((chooser.match(/element\('button'/g)||[]).length,1);
 assert.match(chooser,/type:'button','data-child':profile.id,'aria-label':'Masuk sebagai '/);
 assert.doesNotMatch(chooser,/sp-enter|controlIcon\('chevron/);
 assert.doesNotMatch(read('signature-profile.css'),/\.sp-enter/);
 assert.match(chooser,/card.append\(art,element\('span',\{class:'sp-copy'\},\[identity,message\]\)\)/);
});
test('profile selection retains independent hover, focus and single entry guards',()=>{
 assert.match(chooser,/const active=hovered\|\|focused/);
 assert.match(chooser,/if\(entering\)return/);
 assert.match(chooser,/cards.forEach\(item=>item.setAttribute\('aria-disabled','true'\)\)/);
 assert.match(chooser,/scene.isConnected&&location.hash===originalHash/);
 assert.match(chooser,/chooseProfile\(profile.id\)/);
 assert.match(chooser,/prefers-reduced-motion: reduce/);
 assert.match(read('signature-profile.css'),/\.sp-card:focus-visible/);
 assert.match(read('signature-profile.css'),/prefers-reduced-motion:reduce/);
});
